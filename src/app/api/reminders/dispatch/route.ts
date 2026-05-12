import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, ok } from "@/lib/apiResponse";
import { getLocalDate, getZonedParts, timeToMinutes } from "@/lib/time";
import { buildCreatineReminderMessage, buildPendingNudgeMessage, buildReminderMessage, isLastReminderOfDay, shouldSendReminder } from "@/lib/reminders";
import { sendPush } from "@/lib/webPush";

const PENDING_DELAY_MINUTES = 7;
const PENDING_NUDGE_MINUTES = 35;
const MAX_PENDING_NUDGES = 2;
const QUIET_WINDOW_START = "22:00";
const QUIET_WINDOW_END = "05:00";
const QUIET_TIMEZONE = process.env.CRON_QUIET_TIMEZONE || "America/Bogota";

function isAuthorized(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}` || request.nextUrl.searchParams.get("secret") === secret;
}

function addMinutes(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * 60_000);
}

function isQuietWindow(now: Date) {
  const currentMinute = getZonedParts(now, QUIET_TIMEZONE).minuteOfDay;
  return currentMinute >= timeToMinutes(QUIET_WINDOW_START) || currentMinute < timeToMinutes(QUIET_WINDOW_END);
}

function isCreatineReminderDue(config: { enabled: boolean; reminderTime: string; lastReminderSentAt: Date | null; profile: { timezone: string } }, now: Date) {
  if (!config.enabled) return false;
  const current = getZonedParts(now, config.profile.timezone);
  const reminderMinute = timeToMinutes(config.reminderTime);
  const currentMinute = current.minuteOfDay;
  const insideWindow = currentMinute >= reminderMinute && currentMinute <= reminderMinute + 10;
  if (!insideWindow) return false;
  if (!config.lastReminderSentAt) return true;
  return getLocalDate(config.lastReminderSentAt, config.profile.timezone) !== current.localDate;
}

async function sendToProfileSubscriptions(
  profile: { id: string; pushSubscriptions: Array<{ id: string; endpoint: string; p256dh: string; auth: string; active: boolean }> },
  notification: { title: string; body: string; url?: string; tag: string },
  now: Date,
) {
  const sendResults = await Promise.allSettled(
    profile.pushSubscriptions.map((sub) =>
      sendPush(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        {
          title: notification.title,
          body: notification.body,
          url: notification.url ?? process.env.NEXT_PUBLIC_APP_URL ?? "/",
          tag: notification.tag,
        },
      ),
    ),
  );

  await Promise.all(
    sendResults.map((sendResult, index) => {
      const sub = profile.pushSubscriptions[index];
      if (sendResult.status === "fulfilled") {
        return prisma.pushSubscription.update({ where: { id: sub.id }, data: { lastUsedAt: now, failedAt: null, failReason: null } });
      }
      const message = sendResult.reason instanceof Error ? sendResult.reason.message : "Error desconocido";
      return prisma.pushSubscription.update({
        where: { id: sub.id },
        data: {
          failedAt: now,
          failReason: message,
          active: message.includes("404") || message.includes("410") ? false : sub.active,
        },
      });
    }),
  );

  return {
    sent: sendResults.filter((item) => item.status === "fulfilled").length,
    failed: sendResults.filter((item) => item.status === "rejected").length,
    attempted: sendResults.length,
  };
}

async function createPendingHabit(profileId: string, localDate: string, type: "WATER" | "CREATINE", now: Date, metadata?: Record<string, unknown>) {
  const event = await prisma.reminderEvent.create({
    data: {
      profileId,
      kind: type,
      status: "SENT",
      scheduledAt: now,
      sentAt: now,
      dueAt: addMinutes(now, PENDING_DELAY_MINUTES),
      localDate,
      metadata,
    },
  });

  await prisma.pendingHabit.create({
    data: {
      profileId,
      reminderEventId: event.id,
      type,
      status: "PENDING",
      originalReminderAt: now,
      dueAt: addMinutes(now, PENDING_DELAY_MINUTES),
      localDate,
    },
  });
}

export async function POST(request: NextRequest) {
  try {
    if (!isAuthorized(request)) return fail("No autorizado.", 401);
    const now = new Date();

    if (isQuietWindow(now)) {
      return ok({
        quietWindow: true,
        timezone: QUIET_TIMEZONE,
        window: `${QUIET_WINDOW_START}-${QUIET_WINDOW_END}`,
        checkedProfiles: 0,
        notificationsAttempted: 0,
        notificationsSent: 0,
        notificationsFailed: 0,
      });
    }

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
      creatineEligibleProfiles: 0,
      pendingNudges: 0,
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
      } else {
        result.eligibleProfiles += 1;
        const reminderDecision = decision as typeof decision & { remainingMl: number; consumedTodayMl: number };
        const message = buildReminderMessage(profile.name, reminderDecision.remainingMl, reminderDecision.consumedTodayMl, profile.activeDailyGoalMl, {
          isLastReminder: isLastReminderOfDay(now, profile.timezone, profile.reminderEndTime, profile.reminderIntervalMinutes),
          now,
          timezone: profile.timezone,
        });
        const sendStats = await sendToProfileSubscriptions(
          profile,
          { title: message.title, body: message.body, url: process.env.NEXT_PUBLIC_APP_URL ?? "/", tag: `hydracare-water-${profile.id}` },
          now,
        );
        result.notificationsAttempted += sendStats.attempted;
        result.notificationsSent += sendStats.sent;
        result.notificationsFailed += sendStats.failed;
        await Promise.all([
          prisma.hydrationProfile.update({ where: { id: profile.id }, data: { lastReminderSentAt: now } }),
          createPendingHabit(profile.id, profileLocalDates.get(profile.id)!, "WATER", now, { remainingMl: reminderDecision.remainingMl }),
        ]);
      }
    }

    const creatineConfigs = await prisma.creatineConfig.findMany({
      where: { enabled: true, profile: { pushSubscriptions: { some: { active: true } } } },
      include: { profile: { include: { pushSubscriptions: { where: { active: true } } } } },
    });

    for (const config of creatineConfigs) {
      if (!isCreatineReminderDue(config, now)) continue;
      const localDate = getLocalDate(now, config.profile.timezone);
      const alreadyLogged = await prisma.creatineLog.findFirst({ where: { profileId: config.profileId, localDate } });
      if (alreadyLogged?.status === "TAKEN") continue;

      result.creatineEligibleProfiles += 1;
      const message = buildCreatineReminderMessage(config.profile.name, config.doseText);
      const sendStats = await sendToProfileSubscriptions(
        config.profile,
        {
          title: message.title,
          body: message.body,
          url: process.env.NEXT_PUBLIC_APP_URL ?? "/",
          tag: `hydracare-creatine-${config.profileId}`,
        },
        now,
      );
      result.notificationsAttempted += sendStats.attempted;
      result.notificationsSent += sendStats.sent;
      result.notificationsFailed += sendStats.failed;
      await Promise.all([
        prisma.creatineConfig.update({ where: { id: config.id }, data: { lastReminderSentAt: now } }),
        createPendingHabit(config.profileId, localDate, "CREATINE", now, { doseText: config.doseText }),
      ]);
    }

    const pendingForNudge = await prisma.pendingHabit.findMany({
      where: {
        status: "PENDING",
        dueAt: { lte: now },
        nudgeCount: { lt: MAX_PENDING_NUDGES },
        OR: [{ lastNudgedAt: null }, { lastNudgedAt: { lte: addMinutes(now, -PENDING_NUDGE_MINUTES) } }],
        profile: { pushSubscriptions: { some: { active: true } } },
      },
      include: { profile: { include: { pushSubscriptions: { where: { active: true } } } } },
      take: 30,
    });

    for (const pending of pendingForNudge) {
      const message = buildPendingNudgeMessage(pending.profile.name, pending.type);
      const sendStats = await sendToProfileSubscriptions(
        pending.profile,
        { title: message.title, body: message.body, url: process.env.NEXT_PUBLIC_APP_URL ?? "/", tag: `hydracare-pending-${pending.id}` },
        now,
      );
      result.pendingNudges += 1;
      result.notificationsAttempted += sendStats.attempted;
      result.notificationsSent += sendStats.sent;
      result.notificationsFailed += sendStats.failed;
      await prisma.pendingHabit.update({ where: { id: pending.id }, data: { lastNudgedAt: now, nudgeCount: { increment: 1 } } });
    }

    return ok(result);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "No se pudieron despachar los recordatorios.", 500);
  }
}

export async function GET(request: NextRequest) {
  return POST(request);
}
