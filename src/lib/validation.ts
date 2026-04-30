import { ActivityLevel, BiologicalSex, Gender, HydrationLogSource } from "@prisma/client";
import type { ProfilePayload } from "@/types/hydration";
import { isValidHHmm, timeToMinutes } from "./time";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredNumber(value: unknown, field: string, min: number, max: number) {
  const n = typeof value === "string" ? Number(value) : value;
  if (typeof n !== "number" || !Number.isFinite(n) || n < min || n > max) {
    throw new Error(`${field} debe ser un número entre ${min} y ${max}.`);
  }
  return n;
}

function optionalNumber(value: unknown, field: string, min: number, max: number) {
  if (value === undefined || value === null || value === "") return null;
  return requiredNumber(value, field, min, max);
}

function optionalString(value: unknown, maxLength = 100) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new Error("Se esperaba un texto.");
  return value.trim().slice(0, maxLength);
}

function enumValue<T extends Record<string, string>>(source: T, value: unknown, fallback: T[keyof T]) {
  if (typeof value !== "string") return fallback;
  const values = Object.values(source);
  return values.includes(value) ? (value as T[keyof T]) : fallback;
}

export function parseProfileInput(body: unknown): ProfilePayload {
  if (!isObject(body)) throw new Error("Body inválido.");

  const reminderStartTime = typeof body.reminderStartTime === "string" ? body.reminderStartTime : "08:00";
  const reminderEndTime = typeof body.reminderEndTime === "string" ? body.reminderEndTime : "20:00";

  if (!isValidHHmm(reminderStartTime) || !isValidHHmm(reminderEndTime)) {
    throw new Error("Los horarios deben usar formato HH:mm.");
  }
  if (timeToMinutes(reminderStartTime) >= timeToMinutes(reminderEndTime)) {
    throw new Error("La hora inicial debe ser menor que la hora final.");
  }

  const timezone = typeof body.timezone === "string" && body.timezone.trim() ? body.timezone.trim() : "America/Bogota";
  try {
    new Intl.DateTimeFormat("es-CO", { timeZone: timezone }).format(new Date());
  } catch {
    throw new Error("Zona horaria inválida.");
  }

  return {
    profileId: typeof body.profileId === "string" && body.profileId.trim() ? body.profileId.trim() : undefined,
    name: optionalString(body.name, 80),
    weightKg: requiredNumber(body.weightKg, "weightKg", 20, 250),
    biologicalSex: enumValue(BiologicalSex, body.biologicalSex, BiologicalSex.PREFER_NOT_TO_SAY),
    gender: enumValue(Gender, body.gender, Gender.PREFER_NOT_TO_SAY),
    activityLevel: enumValue(ActivityLevel, body.activityLevel, ActivityLevel.LOW),
    glassSizeMl: Math.round(requiredNumber(body.glassSizeMl ?? 250, "glassSizeMl", 50, 1000)),
    customGlassSizeMl: optionalNumber(body.customGlassSizeMl, "customGlassSizeMl", 50, 1000),
    reminderStartTime,
    reminderEndTime,
    reminderIntervalMinutes: Math.round(requiredNumber(body.reminderIntervalMinutes ?? 60, "reminderIntervalMinutes", 30, 240)),
    allowRemindersAfterGoal: Boolean(body.allowRemindersAfterGoal),
    remindersEnabled: typeof body.remindersEnabled === "boolean" ? body.remindersEnabled : true,
    timezone,
    manualDailyGoalMl: optionalNumber(body.manualDailyGoalMl, "manualDailyGoalMl", 500, 6000),
  };
}

export function parseHydrationLogInput(body: unknown) {
  if (!isObject(body)) throw new Error("Body inválido.");
  return {
    amountMl: Math.round(requiredNumber(body.amountMl, "amountMl", 10, 2000)),
    source: enumValue(HydrationLogSource, body.source, HydrationLogSource.QUICK_ADD),
  };
}

export function parseSubscription(body: unknown) {
  if (!isObject(body)) throw new Error("Body inválido.");
  const subscription = body.subscription;
  if (!isObject(subscription)) throw new Error("subscription es requerido.");
  if (typeof subscription.endpoint !== "string") throw new Error("subscription.endpoint es requerido.");
  if (!isObject(subscription.keys)) throw new Error("subscription.keys es requerido.");
  if (typeof subscription.keys.p256dh !== "string" || typeof subscription.keys.auth !== "string") {
    throw new Error("subscription.keys debe incluir p256dh y auth.");
  }
  return {
    subscription: {
      endpoint: subscription.endpoint,
      keys: {
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
      },
    },
  };
}
