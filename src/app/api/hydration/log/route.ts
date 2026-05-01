import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, ok } from "@/lib/apiResponse";
import { getLocalDate } from "@/lib/time";
import { parseHydrationLogInput } from "@/lib/validation";
import { getAuthenticatedUserId, unauthorizedMessage } from "@/lib/authGuard";
import { markDailyActivity, markPendingCompleted, refreshDailyActivity } from "@/lib/health/activity";

export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return fail(unauthorizedMessage(), 401);

    const input = parseHydrationLogInput(await request.json());
    const profile = await prisma.hydrationProfile.findUnique({ where: { userId } });
    if (!profile) return fail("Primero debes configurar tu perfil.", 404);

    const now = new Date();
    const localDate = getLocalDate(now, profile.timezone);
    const log = await prisma.hydrationLog.create({
      data: {
        profileId: profile.id,
        amountMl: input.amountMl,
        source: input.source,
        loggedAt: now,
        localDate,
      },
    });

    await Promise.all([
      markDailyActivity(profile.id, localDate, "hasWater"),
      markPendingCompleted(profile.id, localDate, "WATER"),
      prisma.reminderEvent.updateMany({
        where: { profileId: profile.id, kind: "WATER", localDate, status: "SENT" },
        data: { status: "CONFIRMED", completedAt: now },
      }),
    ]);

    return ok({ log }, 201);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "No se pudo crear el registro de hidratación.", 400);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return fail(unauthorizedMessage(), 401);

    const logId = request.nextUrl.searchParams.get("logId");
    const profile = await prisma.hydrationProfile.findUnique({ where: { userId } });
    if (!profile) return fail("Perfil no encontrado.", 404);

    const target = logId
      ? await prisma.hydrationLog.findFirst({ where: { id: logId, profileId: profile.id } })
      : await prisma.hydrationLog.findFirst({ where: { profileId: profile.id }, orderBy: { loggedAt: "desc" } });

    if (!target) return fail("Registro no encontrado.", 404);
    await prisma.hydrationLog.delete({ where: { id: target.id } });
    await refreshDailyActivity(profile.id, target.localDate);
    return ok({ deletedLog: target });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "No se pudo eliminar el registro.", 400);
  }
}
