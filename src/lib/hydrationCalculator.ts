import type { ActivityLevel } from "@prisma/client";

const EXTRA: Record<ActivityLevel, number> = {
  LOW: 0,
  MEDIUM: 300,
  HIGH: 600,
};

export function calculateDailyGoalMl(weightKg: number, activityLevel: ActivityLevel) {
  const baseMl = Math.round(weightKg * 35);
  const activityExtraMl = EXTRA[activityLevel] ?? 0;
  const totalMl = baseMl + activityExtraMl;

  return {
    baseMl,
    activityExtraMl,
    totalMl,
    disclaimer: "Valor estimado según peso y actividad. No reemplaza una indicación médica.",
  };
}

export function resolveActiveGoal(calculated: number, manual?: number | null) {
  if (typeof manual === "number" && Number.isFinite(manual) && manual >= 500 && manual <= 6000) {
    return Math.round(manual);
  }
  return Math.round(calculated);
}
