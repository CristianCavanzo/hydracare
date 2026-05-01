import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, ok } from "@/lib/apiResponse";
import { getAuthenticatedUserId, unauthorizedMessage } from "@/lib/authGuard";
import { parsePendingHabitUpdateInput } from "@/lib/validation";
import { markDailyActivity } from "@/lib/health/activity";

export async function PATCH(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return fail(unauthorizedMessage(), 401);

    const profile = await prisma.hydrationProfile.findUnique({ where: { userId } });
    if (!profile) return fail("Primero debes configurar tu perfil.", 404);

    const input = parsePendingHabitUpdateInput(await request.json());
    const pending = await prisma.pendingHabit.findFirst({ where: { id: input.id, profileId: profile.id } });
    if (!pending) return fail("Pendiente no encontrado.", 404);

    const completedAt = input.status === "COMPLETED_LATE" ? new Date() : null;
    const updated = await prisma.pendingHabit.update({
      where: { id: pending.id },
      data: { status: input.status, note: input.note, completedAt },
    });

    if (input.status === "COMPLETED_LATE") {
      await Promise.all([
        pending.type === "WATER" ? markDailyActivity(profile.id, pending.localDate, "hasWater") : markDailyActivity(profile.id, pending.localDate, "hasCreatine"),
        pending.reminderEventId
          ? prisma.reminderEvent.update({ where: { id: pending.reminderEventId }, data: { status: "DELAYED", completedAt: completedAt ?? undefined } })
          : Promise.resolve(),
      ]);
    }

    if (input.status === "SKIPPED" && pending.reminderEventId) {
      await prisma.reminderEvent.update({ where: { id: pending.reminderEventId }, data: { status: "SKIPPED" } });
    }

    return ok({ pending: updated });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "No se pudo actualizar el pendiente.", 400);
  }
}
