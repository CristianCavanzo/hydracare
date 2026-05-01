import type { HydrationProfile } from '@prisma/client';
import { CreatineLogStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getLocalDate, getNextReminderLabel } from '@/lib/time';

const labels = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const REPORT_AI_PROMPT =
    'Actúa como un asistente de salud y hábitos. Analiza este reporte semanal de agua, comida, peso, creatina y adherencia. Dame observaciones útiles, patrones detectados y recomendaciones generales. No des diagnóstico médico. No uses tono alarmista. Prioriza hábitos sostenibles, hidratación, consistencia, proteína suficiente, sueño y actividad física moderada. Si faltan datos, dilo claramente.';

function offsetDate(date: Date, days: number) {
    const copy = new Date(date);
    copy.setUTCDate(copy.getUTCDate() + days);
    return copy;
}

function serializeDate<T extends Record<string, unknown>>(item: T) {
    const out: Record<string, unknown> = { ...item };
    for (const key of Object.keys(out)) {
        if (out[key] instanceof Date) out[key] = (out[key] as Date).toISOString();
    }
    return out as T;
}

function calcStreak(dates: string[], today: string) {
    const set = new Set(dates);
    let current = 0;
    const cursor = new Date(`${today}T00:00:00.000Z`);
    for (let i = 0; i < 365; i += 1) {
        const key = cursor.toISOString().slice(0, 10);
        if (!set.has(key)) break;
        current += 1;
        cursor.setUTCDate(cursor.getUTCDate() - 1);
    }

    const sorted = Array.from(set).sort();
    let best = 0;
    let run = 0;
    let previous: Date | null = null;
    for (const date of sorted) {
        const currentDate = new Date(`${date}T00:00:00.000Z`);
        const diff = previous ? (currentDate.getTime() - previous.getTime()) / 86400000 : 1;
        run = diff === 1 ? run + 1 : 1;
        best = Math.max(best, run);
        previous = currentDate;
    }

    return { current, best: Math.max(best, current) };
}

function streakMessage(current: number) {
    if (current >= 7) return 'Buena consistencia. Mantén el sistema simple.';
    if (current >= 3) return 'Vas acumulando días útiles. No hace falta perfección.';
    if (current === 1) return 'Hoy ya cuenta. Hazlo fácil de repetir mañana.';
    return 'Empieza con una acción pequeña: agua, comida, peso o creatina.';
}

function formatKg(value: number) {
    return Number(value.toFixed(2));
}

function buildWeightTarget(profile: HydrationProfile, latestWeightKg: number | null, weeklyTrendKg: number | null) {
    if (profile.targetWeightKg === null || profile.targetWeightKg === undefined || profile.targetWeight === null || profile.targetWeight === undefined) return null;

    const currentWeightKg = latestWeightKg ?? profile.weightKg ?? null;
    const targetStartWeightKg = profile.targetStartWeightKg ?? currentWeightKg ?? profile.targetWeightKg;
    const totalGoalKg = profile.targetWeightKg - targetStartWeightKg;
    const remainingKg = currentWeightKg === null ? null : profile.targetWeightKg - currentWeightKg;
    const absoluteGoal = Math.abs(totalGoalKg);
    const progressPercentage =
        currentWeightKg === null || absoluteGoal < 0.1
            ? null
            : Math.max(0, Math.min(100, Math.round(((currentWeightKg - targetStartWeightKg) / totalGoalKg) * 100)));

    const direction = absoluteGoal < 0.1 ? 'MAINTAIN' : totalGoalKg < 0 ? 'LOSE' : 'GAIN';
    const trendSupportsGoal =
        weeklyTrendKg !== null && remainingKg !== null && Math.abs(weeklyTrendKg) >= 0.05 && Math.sign(weeklyTrendKg) === Math.sign(remainingKg);
    const estimatedWeeks = trendSupportsGoal ? Math.max(1, Math.ceil(Math.abs(remainingKg / weeklyTrendKg))) : null;

    let statusLabel = 'Meta configurada';
    if (remainingKg !== null && Math.abs(remainingKg) <= 0.25) statusLabel = 'Meta alcanzada';
    else if (direction === 'LOSE') statusLabel = 'Objetivo: bajar de forma gradual';
    else if (direction === 'GAIN') statusLabel = 'Objetivo: subir de forma gradual';
    else if (direction === 'MAINTAIN') statusLabel = 'Objetivo: mantener';

    return {
        targetWeight: profile.targetWeight,
        targetWeightKg: formatKg(profile.targetWeightKg),
        targetWeightUnit: profile.targetWeightUnit,
        targetStartWeightKg: formatKg(targetStartWeightKg),
        targetSetAt: profile.targetWeightSetAt ? profile.targetWeightSetAt.toISOString() : null,
        currentWeightKg: currentWeightKg === null ? null : formatKg(currentWeightKg),
        remainingKg: remainingKg === null ? null : formatKg(remainingKg),
        totalGoalKg: formatKg(totalGoalKg),
        progressPercentage,
        direction,
        estimatedWeeks,
        statusLabel,
    };
}

export async function buildDashboard(profile: HydrationProfile) {
    const now = new Date();
    const localDate = getLocalDate(now, profile.timezone);

    const weeklyDates = Array.from({ length: 7 }, (_, index) => {
        const d = offsetDate(now, index - 6);
        return {
            date: getLocalDate(d, profile.timezone),
            label: labels[d.getUTCDay()],
        };
    });
    const weeklyDateKeys = weeklyDates.map((d) => d.date);

    const [
        todayLogs,
        weeklyLogs,
        activePushDevices,
        mealsToday,
        recentMeals,
        weeklyMeals,
        weightLogs,
        creatineConfig,
        creatineTodayLog,
        creatineWeeklyLogs,
        pendingHabits,
        pendingWeekly,
        reminderEventsWeekly,
        activityRows,
    ] = await Promise.all([
        prisma.hydrationLog.findMany({
            where: { profileId: profile.id, localDate },
            orderBy: { loggedAt: 'desc' },
            select: { id: true, amountMl: true, loggedAt: true, source: true },
        }),
        prisma.hydrationLog.findMany({
            where: {
                profileId: profile.id,
                localDate: { in: weeklyDateKeys },
            },
            select: { amountMl: true, localDate: true },
        }),
        prisma.pushSubscription.count({ where: { profileId: profile.id, active: true } }),
        prisma.mealLog.findMany({
            where: { profileId: profile.id, localDate },
            orderBy: { loggedAt: 'desc' },
        }),
        prisma.mealLog.findMany({
            where: { profileId: profile.id },
            orderBy: { loggedAt: 'desc' },
            take: 5,
            select: { id: true, mealName: true, mealType: true, estimatedCalories: true, proteinGrams: true, loggedAt: true, localDate: true },
        }),
        prisma.mealLog.findMany({
            where: { profileId: profile.id, localDate: { in: weeklyDateKeys } },
            select: { estimatedCalories: true, proteinGrams: true, carbsGrams: true, fatGrams: true, localDate: true },
        }),
        prisma.weightLog.findMany({
            where: { profileId: profile.id },
            orderBy: { loggedAt: 'desc' },
            take: 12,
        }),
        prisma.creatineConfig.findUnique({ where: { profileId: profile.id } }),
        prisma.creatineLog.findFirst({
            where: { profileId: profile.id, localDate },
            orderBy: { loggedAt: 'desc' },
        }),
        prisma.creatineLog.findMany({
            where: { profileId: profile.id, localDate: { in: weeklyDateKeys } },
            orderBy: { loggedAt: 'desc' },
            select: { id: true, status: true, loggedAt: true, localDate: true },
        }),
        prisma.pendingHabit.findMany({
            where: { profileId: profile.id, status: 'PENDING' },
            orderBy: { dueAt: 'asc' },
            take: 10,
        }),
        prisma.pendingHabit.findMany({
            where: { profileId: profile.id, localDate: { in: weeklyDateKeys } },
            select: { type: true, status: true, localDate: true },
        }),
        prisma.reminderEvent.findMany({
            where: { profileId: profile.id, localDate: { in: weeklyDateKeys } },
            select: { kind: true, status: true, localDate: true },
        }),
        prisma.dailyActivity.findMany({
            where: { profileId: profile.id },
            orderBy: { localDate: 'desc' },
            take: 120,
        }),
    ]);

    const totalsByDate = new Map<string, number>();
    for (const log of weeklyLogs) {
        totalsByDate.set(log.localDate, (totalsByDate.get(log.localDate) ?? 0) + log.amountMl);
    }

    const weekly = weeklyDates.map((day) => ({ ...day, totalMl: totalsByDate.get(day.date) ?? 0 }));
    const consumedTodayMl = todayLogs.reduce((sum, log) => sum + log.amountMl, 0);
    const goalMl = profile.activeDailyGoalMl;
    const remainingMl = Math.max(goalMl - consumedTodayMl, 0);
    const percentage = goalMl > 0 ? Math.min(100, Math.round((consumedTodayMl / goalMl) * 100)) : 0;
    const status = percentage >= 100 ? 'GOAL_REACHED' : percentage >= 60 ? 'GOOD_RHYTHM' : 'LOW_CONSUMPTION';

    const latestWeight = weightLogs[0] ?? null;
    const previousWeight = weightLogs[1] ?? null;
    const sevenDaysAgo = weeklyDateKeys[0];
    const weightsThisWeek = weightLogs.filter((log) => log.localDate >= sevenDaysAgo).reverse();
    const weeklyTrendKg = weightsThisWeek.length >= 2 ? weightsThisWeek.at(-1)!.weightKg - weightsThisWeek[0].weightKg : null;
    const weightTarget = buildWeightTarget(profile, latestWeight?.weightKg ?? null, weeklyTrendKg === null ? null : Number(weeklyTrendKg.toFixed(2)));

    const mealsByDate = new Map<string, typeof weeklyMeals>();
    for (const meal of weeklyMeals) {
        const current = mealsByDate.get(meal.localDate) ?? [];
        current.push(meal);
        mealsByDate.set(meal.localDate, current);
    }

    const creatineByDate = new Map(creatineWeeklyLogs.map((log) => [log.localDate, log]));
    const weightDates = new Set(weightLogs.map((log) => log.localDate));
    const weeklyActivity = weeklyDates.map((day) => {
        const dayMeals = mealsByDate.get(day.date) ?? [];
        const creatine = creatineByDate.get(day.date) ?? null;
        const waterMl = totalsByDate.get(day.date) ?? 0;
        const hasWeight = weightDates.has(day.date);
        const completedHabits = Number(waterMl > 0) + Number(dayMeals.length > 0) + Number(hasWeight) + Number(creatine?.status === CreatineLogStatus.TAKEN);
        return {
            ...day,
            waterMl,
            mealsCount: dayMeals.length,
            hasWeight,
            creatineStatus: creatine?.status ?? null,
            completedHabits,
        };
    });

    const activeDates = new Set<string>();
    for (const row of activityRows) {
        if (row.hasWater || row.hasMeal || row.hasWeight || row.hasCreatine || row.healthyActionsCount > 0) activeDates.add(row.localDate);
    }
    for (const day of weeklyActivity) {
        if (day.completedHabits > 0) activeDates.add(day.date);
    }
    const streakBase = calcStreak(Array.from(activeDates), localDate);

    const reportMealDays = Math.max(1, weeklyDates.filter((d) => (mealsByDate.get(d.date) ?? []).length > 0).length);
    const caloriesAverage = Math.round(weeklyMeals.reduce((sum, meal) => sum + meal.estimatedCalories, 0) / reportMealDays);
    const proteinAverage = Math.round(weeklyMeals.reduce((sum, meal) => sum + meal.proteinGrams, 0) / reportMealDays);
    const carbsAverage = Math.round(weeklyMeals.reduce((sum, meal) => sum + meal.carbsGrams, 0) / reportMealDays);
    const fatAverage = Math.round(weeklyMeals.reduce((sum, meal) => sum + meal.fatGrams, 0) / reportMealDays);

    const waterCompletedAlerts = reminderEventsWeekly.filter((event) => event.kind === 'WATER' && event.status === 'CONFIRMED').length;
    const waterDelayedAlerts = pendingWeekly.filter((item) => item.type === 'WATER' && item.status === 'COMPLETED_LATE').length;
    const waterSkippedAlerts = pendingWeekly.filter((item) => item.type === 'WATER' && item.status === 'SKIPPED').length;
    const creatineTaken = creatineWeeklyLogs.filter((log) => log.status === 'TAKEN').length;
    const creatineDelayed = pendingWeekly.filter((item) => item.type === 'CREATINE' && item.status === 'COMPLETED_LATE').length;
    const creatineSkipped = pendingWeekly.filter((item) => item.type === 'CREATINE' && item.status === 'SKIPPED').length + creatineWeeklyLogs.filter((log) => log.status === 'SKIPPED').length;

    return {
        profile: {
            id: profile.id,
            name: profile.name,
            weightKg: profile.weightKg,
            activeDailyGoalMl: profile.activeDailyGoalMl,
            glassSizeMl: profile.glassSizeMl,
            reminderStartTime: profile.reminderStartTime,
            reminderEndTime: profile.reminderEndTime,
            reminderIntervalMinutes: profile.reminderIntervalMinutes,
            remindersEnabled: profile.remindersEnabled,
            timezone: profile.timezone,
            activePushDevices,
            creatineConfig: creatineConfig
                ? {
                      enabled: creatineConfig.enabled,
                      reminderTime: creatineConfig.reminderTime,
                      doseText: creatineConfig.doseText,
                      frequency: creatineConfig.frequency,
                      notes: creatineConfig.notes,
                  }
                : null,
        },
        summary: {
            goalMl,
            consumedTodayMl,
            remainingMl,
            percentage,
            status,
            nextReminder: getNextReminderLabel(now, profile.timezone, profile.reminderStartTime, profile.reminderEndTime, profile.reminderIntervalMinutes, profile.lastReminderSentAt),
            disclaimer: 'HydraCare es una herramienta de hábitos y seguimiento. Sus datos son estimaciones generales y no reemplazan orientación profesional.',
        },
        todayLogs: todayLogs.map((log) => serializeDate(log)),
        weekly,
        health: {
            mealsToday: mealsToday.map((meal) => serializeDate(meal)),
            recentMeals: recentMeals.map((meal) => serializeDate(meal)),
            weight: {
                latest: latestWeight ? serializeDate(latestWeight) : null,
                previous: previousWeight ? { weightKg: previousWeight.weightKg, loggedAt: previousWeight.loggedAt.toISOString(), localDate: previousWeight.localDate } : null,
                changeKg: latestWeight && previousWeight ? Number((latestWeight.weightKg - previousWeight.weightKg).toFixed(2)) : null,
                weeklyTrendKg: weeklyTrendKg === null ? null : Number(weeklyTrendKg.toFixed(2)),
                target: weightTarget,
                history: weightLogs.map((log) => serializeDate(log)),
            },
            creatine: {
                config: creatineConfig
                    ? {
                          enabled: creatineConfig.enabled,
                          reminderTime: creatineConfig.reminderTime,
                          doseText: creatineConfig.doseText,
                          frequency: creatineConfig.frequency,
                          notes: creatineConfig.notes,
                      }
                    : null,
                todayLog: creatineTodayLog ? serializeDate(creatineTodayLog) : null,
                weekly: creatineWeeklyLogs.map((log) => serializeDate(log)),
            },
            pendingHabits: pendingHabits.map((item) => serializeDate(item)),
            streak: {
                current: streakBase.current,
                best: streakBase.best,
                message: streakMessage(streakBase.current),
            },
            weeklyActivity,
            weeklyReport: {
                caloriesAverage,
                proteinAverage,
                carbsAverage,
                fatAverage,
                waterCompletedAlerts,
                waterDelayedAlerts,
                waterSkippedAlerts,
                creatineTaken,
                creatineDelayed,
                creatineSkipped,
                notes: [REPORT_AI_PROMPT],
            },
        },
    };
}
