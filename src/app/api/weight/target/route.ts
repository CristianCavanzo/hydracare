import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, ok } from "@/lib/apiResponse";
import { getAuthenticatedUserId, unauthorizedMessage } from "@/lib/authGuard";
import { parseWeightTargetInput } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return fail(unauthorizedMessage(), 401);

    const profile = await prisma.hydrationProfile.findUnique({ where: { userId } });
    if (!profile) return fail("Primero debes configurar tu perfil.", 404);

    const input = parseWeightTargetInput(await request.json());
    const latestWeight = await prisma.weightLog.findFirst({
      where: { profileId: profile.id },
      orderBy: { loggedAt: "desc" },
      select: { weightKg: true },
    });

    const targetStartWeightKg = latestWeight?.weightKg ?? profile.weightKg;

    const updated = await prisma.hydrationProfile.update({
      where: { id: profile.id },
      data: {
        targetWeight: input.targetWeight,
        targetWeightKg: input.targetWeightKg,
        targetWeightUnit: input.targetWeightUnit,
        targetStartWeightKg,
        targetWeightSetAt: new Date(),
      },
      select: { targetWeight: true, targetWeightKg: true, targetWeightUnit: true, targetStartWeightKg: true, targetWeightSetAt: true },
    });

    return ok({ target: updated }, 201);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "No se pudo guardar la meta de peso.", 400);
  }
}

export async function DELETE() {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return fail(unauthorizedMessage(), 401);

    const profile = await prisma.hydrationProfile.findUnique({ where: { userId } });
    if (!profile) return fail("Primero debes configurar tu perfil.", 404);

    await prisma.hydrationProfile.update({
      where: { id: profile.id },
      data: {
        targetWeight: null,
        targetWeightKg: null,
        targetStartWeightKg: null,
        targetWeightSetAt: null,
      },
    });

    return ok({ target: null });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "No se pudo quitar la meta de peso.", 400);
  }
}
