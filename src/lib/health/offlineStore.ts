"use client";

import type { DashboardResponse, HealthSyncAction } from "@/types/hydration";

const DASHBOARD_KEY = "hydracare.dashboard.cache.v2";
const QUEUE_KEY = "hydracare.offline.queue.v2";

function safeLocalStorage() {
  if (typeof window === "undefined") return null;
  return window.localStorage;
}

export function makeOfflineAction<T extends HealthSyncAction["type"]>(type: T, payload: Extract<HealthSyncAction, { type: T }>["payload"]): HealthSyncAction {
  return {
    id: `${type}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    type,
    payload,
    createdAt: new Date().toISOString(),
  } as HealthSyncAction;
}

export function saveCachedDashboard(data: DashboardResponse) {
  const storage = safeLocalStorage();
  if (!storage) return;
  storage.setItem(DASHBOARD_KEY, JSON.stringify(data));
}

export function loadCachedDashboard(): DashboardResponse | null {
  const storage = safeLocalStorage();
  if (!storage) return null;
  const raw = storage.getItem(DASHBOARD_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as DashboardResponse;
  } catch {
    return null;
  }
}

export function getOfflineQueue(): HealthSyncAction[] {
  const storage = safeLocalStorage();
  if (!storage) return [];
  const raw = storage.getItem(QUEUE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HealthSyncAction[]) : [];
  } catch {
    return [];
  }
}

export function setOfflineQueue(actions: HealthSyncAction[]) {
  const storage = safeLocalStorage();
  if (!storage) return;
  storage.setItem(QUEUE_KEY, JSON.stringify(actions));
}

export function enqueueOfflineAction(action: HealthSyncAction) {
  setOfflineQueue([...getOfflineQueue(), action]);
}

function localDateFor(data: DashboardResponse, date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: data.profile.timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function applyOfflineAction(data: DashboardResponse, action: HealthSyncAction): DashboardResponse {
  const next = JSON.parse(JSON.stringify(data)) as DashboardResponse;
  const now = new Date(action.createdAt);
  const date = localDateFor(next, now);

  if (action.type === "hydration:add") {
    const amountMl = action.payload.amountMl;
    next.todayLogs.unshift({ id: action.id, amountMl, loggedAt: action.createdAt, source: action.payload.source ?? "QUICK_ADD" });
    next.summary.consumedTodayMl += amountMl;
    next.summary.remainingMl = Math.max(next.summary.goalMl - next.summary.consumedTodayMl, 0);
    next.summary.percentage = Math.min(100, Math.round((next.summary.consumedTodayMl / next.summary.goalMl) * 100));
    const weeklyDay = next.weekly.find((item) => item.date === date);
    if (weeklyDay) weeklyDay.totalMl += amountMl;
  }

  if (action.type === "meal:add") {
    const meal = {
      id: action.id,
      ...action.payload,
      loggedAt: action.createdAt,
      localDate: date,
      recommendation: action.payload.recommendation ?? null,
      userNotes: action.payload.userNotes ?? null,
    };
    next.health.mealsToday.unshift(meal);
    next.health.recentMeals.unshift({
      id: action.id,
      mealName: action.payload.mealName,
      mealType: action.payload.mealType,
      estimatedCalories: action.payload.estimatedCalories,
      proteinGrams: action.payload.proteinGrams,
      loggedAt: action.createdAt,
      localDate: date,
    });
  }

  if (action.type === "weight:add") {
    const weightKg = action.payload.unit === "KG" ? action.payload.weight : action.payload.weight * 0.45359237;
    const weight = { id: action.id, ...action.payload, weightKg, note: action.payload.note ?? null, loggedAt: action.createdAt, localDate: date };
    next.health.weight.previous = next.health.weight.latest ? { weightKg: next.health.weight.latest.weightKg, loggedAt: next.health.weight.latest.loggedAt, localDate: next.health.weight.latest.localDate } : null;
    next.health.weight.latest = weight;
    next.health.weight.history.unshift(weight);
    next.health.weight.changeKg = next.health.weight.previous ? Number((weightKg - next.health.weight.previous.weightKg).toFixed(2)) : null;

    if (next.health.weight.target) {
      const target = next.health.weight.target;
      const totalGoalKg = target.targetWeightKg - target.targetStartWeightKg;
      const remainingKg = target.targetWeightKg - weightKg;
      target.currentWeightKg = Number(weightKg.toFixed(2));
      target.remainingKg = Number(remainingKg.toFixed(2));
      target.progressPercentage = Math.abs(totalGoalKg) < 0.1 ? null : Math.max(0, Math.min(100, Math.round(((weightKg - target.targetStartWeightKg) / totalGoalKg) * 100)));
      if (Math.abs(remainingKg) <= 0.25) target.statusLabel = "Meta alcanzada";
    }
  }

  if (action.type === "creatine-config:update") {
    next.profile.creatineConfig = {
      enabled: action.payload.enabled,
      reminderTime: action.payload.reminderTime,
      doseText: action.payload.doseText ?? null,
      frequency: action.payload.frequency ?? "DAILY",
      notes: action.payload.notes ?? null,
    };
    next.health.creatine.config = next.profile.creatineConfig;
  }

  if (action.type === "creatine-log:add") {
    const log = { id: action.id, status: action.payload.status, doseText: action.payload.doseText ?? null, note: action.payload.note ?? null, loggedAt: action.createdAt, localDate: date };
    next.health.creatine.todayLog = log;
    next.health.creatine.weekly.unshift(log);
  }

  if (action.type === "pending:update") {
    next.health.pendingHabits = next.health.pendingHabits.map((item) =>
      item.id === action.payload.id
        ? { ...item, status: action.payload.status, completedAt: action.payload.status === "COMPLETED_LATE" ? action.createdAt : null, note: action.payload.note ?? item.note }
        : item,
    );
  }

  const activeToday = next.todayLogs.length > 0 || next.health.mealsToday.length > 0 || Boolean(next.health.weight.latest?.localDate === date) || next.health.creatine.todayLog?.status === "TAKEN";
  if (activeToday && next.health.streak.current === 0) next.health.streak.current = 1;
  next.health.streak.best = Math.max(next.health.streak.best, next.health.streak.current);
  return next;
}
