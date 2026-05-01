import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, ok } from "@/lib/apiResponse";
import { getAuthenticatedUserId, unauthorizedMessage } from "@/lib/authGuard";
import { getLocalDate } from "@/lib/time";
import { parseCreatineLogInput } from "@/lib/validation";
import { markDailyActivity, markPendingCompleted, refreshDailyActivity } from "@/lib/health/activity";

export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return fail(unauthorizedMessage(), 401);

    const profile = await prisma.hydrationProfile.findUnique({ where: { userId } });
    if (!profile) return fail("Primero debes configurar tu perfil.", 404);

    const input = parseCreatineLogInput(await request.json());
    const localDate = getLocalDate(input.loggedAt, profile.timezone);
    const log = await prisma.creatineLog.create({
      data: {
        profileId: profile.id,
        status: input.status,
        doseText: input.doseText,
        note: input.note,
        loggedAt: input.loggedAt,
        localDate,
      },
    });

    if (input.status === "TAKEN" || input.status === "DELAYED") {
      await Promise.all([
        markDailyActivity(profile.id, localDate, "hasCreatine"),
        markPendingCompleted(profile.id, localDate, "CREATINE"),
        prisma.reminderEvent.updateMany({
          where: { profileId: profile.id, kind: "CREATINE", localDate, status: "SENT" },
          data: { status: "CONFIRMED", completedAt: input.loggedAt },
        }),
      ]);
    }

    return ok({ log }, 201);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "No se pudo guardar el registro de creatina.", 400);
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
      ? await prisma.creatineLog.findFirst({ where: { id: logId, profileId: profile.id } })
      : await prisma.creatineLog.findFirst({ where: { profileId: profile.id }, orderBy: { loggedAt: "desc" } });

    if (!target) return fail("Registro de creatina no encontrado.", 404);
    await prisma.creatineLog.delete({ where: { id: target.id } });
    await refreshDailyActivity(profile.id, target.localDate);
    return ok({ deletedLog: target });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "No se pudo eliminar el registro de creatina.", 400);
  }
}
