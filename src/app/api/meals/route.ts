import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, ok } from "@/lib/apiResponse";
import { getAuthenticatedUserId, unauthorizedMessage } from "@/lib/authGuard";
import { getLocalDate } from "@/lib/time";
import { parseMealLogInput } from "@/lib/validation";
import { markDailyActivity, refreshDailyActivity } from "@/lib/health/activity";

export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return fail(unauthorizedMessage(), 401);

    const profile = await prisma.hydrationProfile.findUnique({ where: { userId } });
    if (!profile) return fail("Primero debes configurar tu perfil.", 404);

    const input = parseMealLogInput(await request.json());
    const localDate = getLocalDate(input.loggedAt, profile.timezone);
    const meal = await prisma.mealLog.create({
      data: {
        profileId: profile.id,
        mealName: input.mealName,
        mealType: input.mealType,
        description: input.description,
        estimatedCalories: input.estimatedCalories,
        proteinGrams: input.proteinGrams,
        carbsGrams: input.carbsGrams,
        fatGrams: input.fatGrams,
        confidence: input.confidence,
        assumptions: input.assumptions,
        recommendation: input.recommendation,
        userNotes: input.userNotes,
        loggedAt: input.loggedAt,
        localDate,
      },
    });

    await markDailyActivity(profile.id, localDate, "hasMeal");
    return ok({ meal }, 201);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "No se pudo guardar la comida.", 400);
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return fail(unauthorizedMessage(), 401);

    const mealId = request.nextUrl.searchParams.get("mealId");
    if (!mealId) return fail("Falta mealId.", 400);

    const profile = await prisma.hydrationProfile.findUnique({ where: { userId } });
    if (!profile) return fail("Perfil no encontrado.", 404);

    const target = await prisma.mealLog.findFirst({ where: { id: mealId, profileId: profile.id } });
    if (!target) return fail("Comida no encontrada.", 404);

    await prisma.mealLog.delete({ where: { id: target.id } });
    await refreshDailyActivity(profile.id, target.localDate);
    return ok({ deletedMeal: target });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "No se pudo eliminar la comida.", 400);
  }
}
