import type { HydrationLog, HydrationProfile } from "@prisma/client";
import { isNowInsideWindow } from "./time";

export function shouldSendReminder(profile: HydrationProfile, todayLogs: HydrationLog[], now: Date) {
  if (!profile.remindersEnabled) return { allowed: false, reason: "REMINDERS_DISABLED" as const };
  if (!isNowInsideWindow(now, profile.timezone, profile.reminderStartTime, profile.reminderEndTime)) {
    return { allowed: false, reason: "OUTSIDE_WINDOW" as const };
  }

  const consumedTodayMl = todayLogs.reduce((sum, log) => sum + log.amountMl, 0);
  const remainingMl = Math.max(profile.activeDailyGoalMl - consumedTodayMl, 0);

  if (remainingMl <= 0 && !profile.allowRemindersAfterGoal) {
    return { allowed: false, reason: "GOAL_REACHED" as const };
  }

  if (profile.lastReminderSentAt) {
    const minutesSinceLast = (now.getTime() - profile.lastReminderSentAt.getTime()) / 1000 / 60;
    if (minutesSinceLast < profile.reminderIntervalMinutes) {
      return { allowed: false, reason: "INTERVAL_NOT_REACHED" as const };
    }
  }

  return { allowed: true, reason: "ALLOWED" as const, consumedTodayMl, remainingMl };
}

export function buildReminderMessage(name: string | null | undefined, remainingMl: number, consumedTodayMl: number, goalMl: number) {
  const prefix = name ? `${name}, ` : "";
  if (remainingMl <= 0) {
    return {
      title: "Meta de hidratación cumplida",
      body: `${prefix}ya completaste la meta de hoy. Mantén un consumo normal y evita excederte.`,
    };
  }
  if (consumedTodayMl === 0) {
    return {
      title: "Momento de tomar agua",
      body: `${prefix}empieza con un vaso de agua. Aún faltan ${remainingMl} ml para hoy.`,
    };
  }
  const progress = Math.round((consumedTodayMl / goalMl) * 100);
  if (progress >= 60) {
    return {
      title: "Vas en buen ritmo",
      body: `${prefix}un vaso más te acerca a la meta. Aún faltan ${remainingMl} ml para hoy.`,
    };
  }
  return {
    title: "Recordatorio de hidratación",
    body: `${prefix}la clave es constancia, no tomar grandes cantidades de una sola vez. Aún faltan ${remainingMl} ml para hoy.`,
  };
}
