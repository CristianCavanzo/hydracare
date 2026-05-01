import {
  ActivityLevel,
  BiologicalSex,
  CreatineFrequency,
  CreatineLogStatus,
  Gender,
  HydrationLogSource,
  MealConfidence,
  MealType,
  PendingHabitStatus,
  WeightUnit,
} from "@prisma/client";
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

function requiredString(value: unknown, field: string, maxLength = 140) {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${field} es requerido.`);
  return value.trim().slice(0, maxLength);
}

function optionalStringArray(value: unknown, maxItems = 8, maxLength = 140) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string" && Boolean(item.trim()))
    .slice(0, maxItems)
    .map((item) => item.trim().slice(0, maxLength));
}

function enumValue<T extends Record<string, string>>(source: T, value: unknown, fallback: T[keyof T]) {
  if (typeof value !== "string") return fallback;
  const normalized = value.toUpperCase();
  const values = Object.values(source);
  return values.includes(normalized) ? (normalized as T[keyof T]) : fallback;
}

function optionalDate(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return new Date();
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) throw new Error("Fecha inválida.");
  return parsed;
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

export function parseMealLogInput(body: unknown) {
  if (!isObject(body)) throw new Error("Body inválido.");
  return {
    mealName: requiredString(body.mealName, "mealName", 120),
    mealType: enumValue(MealType, body.mealType, MealType.OTHER),
    description: requiredString(body.description, "description", 1200),
    estimatedCalories: Math.round(requiredNumber(body.estimatedCalories, "estimatedCalories", 0, 6000)),
    proteinGrams: requiredNumber(body.proteinGrams, "proteinGrams", 0, 400),
    carbsGrams: requiredNumber(body.carbsGrams, "carbsGrams", 0, 800),
    fatGrams: requiredNumber(body.fatGrams, "fatGrams", 0, 400),
    confidence: enumValue(MealConfidence, body.confidence, MealConfidence.MEDIUM),
    assumptions: optionalStringArray(body.assumptions),
    recommendation: optionalString(body.recommendation, 500),
    userNotes: optionalString(body.userNotes, 800),
    loggedAt: optionalDate(body.loggedAt),
  };
}

export function parseWeightLogInput(body: unknown) {
  if (!isObject(body)) throw new Error("Body inválido.");
  const unit = enumValue(WeightUnit, body.unit, WeightUnit.KG);
  const weight = requiredNumber(body.weight, "weight", unit === WeightUnit.KG ? 20 : 44, unit === WeightUnit.KG ? 250 : 550);
  return {
    weight,
    unit,
    weightKg: unit === WeightUnit.KG ? weight : weight * 0.45359237,
    note: optionalString(body.note, 500),
    loggedAt: optionalDate(body.loggedAt),
  };
}

export function parseWeightTargetInput(body: unknown) {
  if (!isObject(body)) throw new Error("Body inválido.");
  const unit = enumValue(WeightUnit, body.unit, WeightUnit.KG);
  const targetWeight = requiredNumber(body.targetWeight, "targetWeight", unit === WeightUnit.KG ? 20 : 44, unit === WeightUnit.KG ? 250 : 550);
  return {
    targetWeight,
    targetWeightUnit: unit,
    targetWeightKg: unit === WeightUnit.KG ? targetWeight : targetWeight * 0.45359237,
  };
}

export function parseCreatineConfigInput(body: unknown) {
  if (!isObject(body)) throw new Error("Body inválido.");
  const reminderTime = typeof body.reminderTime === "string" ? body.reminderTime : "09:00";
  if (!isValidHHmm(reminderTime)) throw new Error("La hora de creatina debe usar formato HH:mm.");
  return {
    enabled: Boolean(body.enabled),
    reminderTime,
    doseText: optionalString(body.doseText, 40),
    frequency: enumValue(CreatineFrequency, body.frequency, CreatineFrequency.DAILY),
    notes: optionalString(body.notes, 500),
  };
}

export function parseCreatineLogInput(body: unknown) {
  if (!isObject(body)) throw new Error("Body inválido.");
  const status = enumValue(CreatineLogStatus, body.status, CreatineLogStatus.TAKEN);
  if (status === CreatineLogStatus.PENDING) throw new Error("El registro diario debe ser tomado, omitido o retrasado.");
  return {
    status,
    doseText: optionalString(body.doseText, 40),
    note: optionalString(body.note, 500),
    loggedAt: optionalDate(body.loggedAt),
  };
}

export function parsePendingHabitUpdateInput(body: unknown) {
  if (!isObject(body)) throw new Error("Body inválido.");
  const id = requiredString(body.id, "id", 80);
  const status = enumValue(PendingHabitStatus, body.status, PendingHabitStatus.COMPLETED_LATE);
  if (status === PendingHabitStatus.PENDING) throw new Error("El pendiente debe completarse tarde u omitirse.");
  return {
    id,
    status,
    note: optionalString(body.note, 500),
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
