import { prisma } from "@/lib/prisma";

type ActivityFlag = "hasWater" | "hasMeal" | "hasWeight" | "hasCreatine";

function countActions(flags: Record<ActivityFlag, boolean>) {
  return Number(flags.hasWater) + Number(flags.hasMeal) + Number(flags.hasWeight) + Number(flags.hasCreatine);
}

export async function markDailyActivity(profileId: string, localDate: string, flag: ActivityFlag) {
  const existing = await prisma.dailyActivity.findUnique({ where: { profileId_localDate: { profileId, localDate } } });
  const nextFlags = {
    hasWater: existing?.hasWater ?? false,
    hasMeal: existing?.hasMeal ?? false,
    hasWeight: existing?.hasWeight ?? false,
    hasCreatine: existing?.hasCreatine ?? false,
    [flag]: true,
  };

  return prisma.dailyActivity.upsert({
    where: { profileId_localDate: { profileId, localDate } },
    create: {
      profileId,
      localDate,
      ...nextFlags,
      healthyActionsCount: countActions(nextFlags),
    },
    update: {
      ...nextFlags,
      healthyActionsCount: countActions(nextFlags),
    },
  });
}

export async function refreshDailyActivity(profileId: string, localDate: string) {
  const [waterCount, mealCount, weightCount, creatineCount] = await Promise.all([
    prisma.hydrationLog.count({ where: { profileId, localDate } }),
    prisma.mealLog.count({ where: { profileId, localDate } }),
    prisma.weightLog.count({ where: { profileId, localDate } }),
    prisma.creatineLog.count({ where: { profileId, localDate, status: { in: ["TAKEN", "DELAYED"] } } }),
  ]);

  const nextFlags = {
    hasWater: waterCount > 0,
    hasMeal: mealCount > 0,
    hasWeight: weightCount > 0,
    hasCreatine: creatineCount > 0,
  };

  return prisma.dailyActivity.upsert({
    where: { profileId_localDate: { profileId, localDate } },
    create: {
      profileId,
      localDate,
      ...nextFlags,
      healthyActionsCount: countActions(nextFlags),
    },
    update: {
      ...nextFlags,
      healthyActionsCount: countActions(nextFlags),
    },
  });
}

export async function markPendingCompleted(profileId: string, localDate: string, type: "WATER" | "CREATINE") {
  const now = new Date();
  return prisma.pendingHabit.updateMany({
    where: { profileId, localDate, type, status: "PENDING" },
    data: { status: "COMPLETED_LATE", completedAt: now },
  });
}
