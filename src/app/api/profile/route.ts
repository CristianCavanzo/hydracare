import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, ok } from "@/lib/apiResponse";
import { calculateDailyGoalMl, resolveActiveGoal } from "@/lib/hydrationCalculator";
import { parseProfileInput } from "@/lib/validation";
import { getAuthenticatedUserId, unauthorizedMessage } from "@/lib/authGuard";

export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return fail(unauthorizedMessage(), 401);

    const input = parseProfileInput(await request.json());
    const calculation = calculateDailyGoalMl(input.weightKg, input.activityLevel ?? "LOW");
    const activeDailyGoalMl = resolveActiveGoal(calculation.totalMl, input.manualDailyGoalMl);

    const data = {
      userId,
      name: input.name,
      weightKg: input.weightKg,
      biologicalSex: input.biologicalSex,
      gender: input.gender,
      activityLevel: input.activityLevel,
      glassSizeMl: input.glassSizeMl,
      customGlassSizeMl: input.customGlassSizeMl,
      calculatedDailyGoalMl: calculation.totalMl,
      manualDailyGoalMl: input.manualDailyGoalMl,
      activeDailyGoalMl,
      reminderStartTime: input.reminderStartTime,
      reminderEndTime: input.reminderEndTime,
      reminderIntervalMinutes: input.reminderIntervalMinutes,
      allowRemindersAfterGoal: input.allowRemindersAfterGoal,
      remindersEnabled: input.remindersEnabled,
      timezone: input.timezone,
    };

    const profile = await prisma.hydrationProfile.upsert({
      where: { userId },
      create: data,
      update: data,
    });

    return ok({
      profile,
      calculation,
      medicalDisclaimer: "Esta meta de hidratación es una estimación general y no reemplaza una indicación médica.",
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "No se pudo guardar el perfil.", 400);
  }
}

export async function GET() {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return fail(unauthorizedMessage(), 401);

    const profile = await prisma.hydrationProfile.findUnique({ where: { userId } });
    if (!profile) return fail("Perfil no encontrado.", 404);
    return ok({ profile });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "No se pudo cargar el perfil.", 400);
  }
}
