import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, ok } from "@/lib/apiResponse";
import { getLocalDate } from "@/lib/time";
import { buildReminderMessage, shouldSendReminder } from "@/lib/reminders";
import { sendPush } from "@/lib/webPush";

function isAuthorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}` || request.nextUrl.searchParams.get("secret") === secret;
}

export async function POST(request: NextRequest) {
  try {
    if (!isAuthorized(request)) return fail("No autorizado.", 401);
    const now = new Date();

    const profiles = await prisma.hydrationProfile.findMany({
      where: { remindersEnabled: true, pushSubscriptions: { some: { active: true } } },
      include: { pushSubscriptions: { where: { active: true } } },
    });

    const profileLocalDates = new Map(profiles.map((profile) => [profile.id, getLocalDate(now, profile.timezone)]));
    const localDates = Array.from(new Set(profileLocalDates.values()));
    const logs = profiles.length
      ? await prisma.hydrationLog.findMany({
          where: {
            profileId: { in: profiles.map((profile) => profile.id) },
            localDate: { in: localDates },
          },
        })
      : [];

    const logsByProfile = new Map<string, typeof logs>();
    for (const log of logs) {
      const localDate = profileLocalDates.get(log.profileId);
      if (localDate !== log.localDate) continue;
      const current = logsByProfile.get(log.profileId) ?? [];
      current.push(log);
      logsByProfile.set(log.profileId, current);
    }

    const result = {
      checkedProfiles: profiles.length,
      eligibleProfiles: 0,
      notificationsAttempted: 0,
      notificationsSent: 0,
      notificationsFailed: 0,
      skipped: [] as Array<{ profileId: string; reason: string }>,
    };

    for (const profile of profiles) {
      const todayLogs = logsByProfile.get(profile.id) ?? [];
      const decision = shouldSendReminder(profile, todayLogs, now);
      if (!decision.allowed) {
        result.skipped.push({ profileId: profile.id, reason: decision.reason });
        continue;
      }

      result.eligibleProfiles += 1;
      const message = buildReminderMessage(profile.name, decision.remainingMl, decision.consumedTodayMl, profile.activeDailyGoalMl);

      const sendResults = await Promise.allSettled(
        profile.pushSubscriptions.map((sub) =>
          sendPush(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            {
              title: message.title,
              body: message.body,
              url: process.env.NEXT_PUBLIC_APP_URL ?? "/",
              tag: `hydracare-${profile.id}`,
            }
          )
        )
      );

      result.notificationsAttempted += sendResults.length;

      await Promise.all(
        sendResults.map((sendResult, index) => {
          const sub = profile.pushSubscriptions[index];
          if (sendResult.status === "fulfilled") {
            result.notificationsSent += 1;
            return prisma.pushSubscription.update({ where: { id: sub.id }, data: { lastUsedAt: now, failedAt: null, failReason: null } });
          }

          result.notificationsFailed += 1;
          const message = sendResult.reason instanceof Error ? sendResult.reason.message : "Error desconocido";
          return prisma.pushSubscription.update({
            where: { id: sub.id },
            data: {
              failedAt: now,
              failReason: message,
              active: message.includes("404") || message.includes("410") ? false : sub.active,
            },
          });
        })
      );

      await prisma.hydrationProfile.update({ where: { id: profile.id }, data: { lastReminderSentAt: now } });
    }

    return ok(result);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "No se pudieron despachar los recordatorios.", 500);
  }
}

export async function GET(request: NextRequest) {
  return POST(request);
}
