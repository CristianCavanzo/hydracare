import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, ok } from "@/lib/apiResponse";
import { getAuthenticatedUserId, unauthorizedMessage } from "@/lib/authGuard";
import { getLocalDate } from "@/lib/time";
import { parseWeightLogInput } from "@/lib/validation";
import { markDailyActivity, refreshDailyActivity } from "@/lib/health/activity";

export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return fail(unauthorizedMessage(), 401);

    const profile = await prisma.hydrationProfile.findUnique({ where: { userId } });
    if (!profile) return fail("Primero debes configurar tu perfil.", 404);

    const input = parseWeightLogInput(await request.json());
    const localDate = getLocalDate(input.loggedAt, profile.timezone);
    const weight = await prisma.weightLog.create({
      data: {
        profileId: profile.id,
        weight: input.weight,
        unit: input.unit,
        weightKg: input.weightKg,
        note: input.note,
        loggedAt: input.loggedAt,
        localDate,
      },
    });

    await markDailyActivity(profile.id, localDate, "hasWeight");
    return ok({ weight }, 201);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "No se pudo guardar el peso.", 400);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return fail(unauthorizedMessage(), 401);

    const weightId = request.nextUrl.searchParams.get("weightId");
    if (!weightId) return fail("Falta weightId.", 400);

    const profile = await prisma.hydrationProfile.findUnique({ where: { userId } });
    if (!profile) return fail("Perfil no encontrado.", 404);

    const target = await prisma.weightLog.findFirst({ where: { id: weightId, profileId: profile.id } });
    if (!target) return fail("Registro de peso no encontrado.", 404);

    await prisma.weightLog.delete({ where: { id: target.id } });
    await refreshDailyActivity(profile.id, target.localDate);
    return ok({ deletedWeight: target });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "No se pudo eliminar el peso.", 400);
  }
}
