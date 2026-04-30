import type { HydrationProfile } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getLocalDate, getNextReminderLabel } from '@/lib/time';

const labels = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

function offsetDate(date: Date, days: number) {
    const copy = new Date(date);
    copy.setUTCDate(copy.getUTCDate() + days);
    return copy;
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

    const [todayLogs, weeklyLogs, activePushDevices] = await Promise.all([
        prisma.hydrationLog.findMany({
            where: { profileId: profile.id, localDate },
            orderBy: { loggedAt: 'desc' },
            select: { id: true, amountMl: true, loggedAt: true, source: true },
        }),
        prisma.hydrationLog.findMany({
            where: {
                profileId: profile.id,
                localDate: { in: weeklyDates.map((d) => d.date) },
            },
            select: { amountMl: true, localDate: true },
        }),
        prisma.pushSubscription.count({
            where: { profileId: profile.id, active: true },
        }),
    ]);

    const totalsByDate = new Map<string, number>();
    for (const log of weeklyLogs) {
        totalsByDate.set(
            log.localDate,
            (totalsByDate.get(log.localDate) ?? 0) + log.amountMl,
        );
    }

    const weekly = weeklyDates.map((day) => ({
        ...day,
        totalMl: totalsByDate.get(day.date) ?? 0,
    }));

    const consumedTodayMl = todayLogs.reduce(
        (sum, log) => sum + log.amountMl,
        0,
    );
    const goalMl = profile.activeDailyGoalMl;
    const remainingMl = Math.max(goalMl - consumedTodayMl, 0);
    const percentage =
        goalMl > 0
            ? Math.min(100, Math.round((consumedTodayMl / goalMl) * 100))
            : 0;
    const status =
        percentage >= 100
            ? 'GOAL_REACHED'
            : percentage >= 60
              ? 'GOOD_RHYTHM'
              : 'LOW_CONSUMPTION';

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
        },
        summary: {
            goalMl,
            consumedTodayMl,
            remainingMl,
            percentage,
            status,
            nextReminder: getNextReminderLabel(
                now,
                profile.timezone,
                profile.reminderStartTime,
                profile.reminderEndTime,
                profile.reminderIntervalMinutes,
                profile.lastReminderSentAt,
            ),
        },
        todayLogs,
        weekly,
    };
}
