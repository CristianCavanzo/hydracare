"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  CreatineConfigPayload,
  CreatineLogPayload,
  DashboardResponse,
  HealthSyncAction,
  MealPayload,
  PendingHabitUpdatePayload,
  ProfilePayload,
  WeightPayload,
  WeightTargetPayload,
} from "@/types/hydration";
import {
  addHydrationLog,
  deleteCreatineLog,
  deleteHydrationLog,
  deleteMealLog,
  deleteWeightLog,
  loadDashboard,
  saveCreatineConfig,
  saveCreatineLog,
  saveMealLog,
  saveProfile,
  savePushSubscription,
  saveWeightLog,
  saveWeightTarget,
  clearWeightTarget,
  sendPushTest,
  syncHealthActions,
  updatePendingHabit,
} from "@/lib/frontend";
import { rewardGoalReached, rewardHealthyAction } from "@/lib/confetti";
import {
  applyOfflineAction,
  enqueueOfflineAction,
  getOfflineQueue,
  loadCachedDashboard,
  makeOfflineAction,
  saveCachedDashboard,
  setOfflineQueue,
} from "@/lib/health/offlineStore";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let index = 0; index < rawData.length; index += 1) outputArray[index] = rawData.charCodeAt(index);
  return outputArray;
}

const mantaFirstActionMessages = [
  "Que bonito empezar el dia cuidandote. Un paso pequeno tambien cambia el ritmo.",
  "Primer gesto del dia registrado. Estoy contigo: suave, constante y sin presion.",
  "Asi se abre un buen dia: con una accion pequena para ti.",
];

const mantaEveningMessages = [
  "Cerramos con calma. Lo que hiciste hoy cuenta, incluso si no fue perfecto.",
  "Gracias por volver a cuidarte hoy. Descansa sabiendo que sumaste algo bueno.",
  "Ultimo tramo del dia: respira, registra lo que falta y baja el ritmo.",
];

function randomMantaMessage(messages: string[]) {
  return messages[Math.floor(Math.random() * messages.length)];
}

function getLocalNowParts(timezone: string) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(new Date());
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  const hour = Number(get("hour"));
  const minute = Number(get("minute"));

  return {
    hour,
    minute,
    minuteOfDay: hour * 60 + minute,
    localDate: `${get("year")}-${get("month")}-${get("day")}`,
  };
}

function timeToMinutes(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function countLoggedHabitsToday(dashboard: DashboardResponse) {
  const { localDate } = getLocalNowParts(dashboard.profile.timezone);
  const creatineStatus = dashboard.health.creatine.todayLog?.status;
  const hasWater = dashboard.summary.consumedTodayMl > 0 || dashboard.todayLogs.length > 0;
  const hasMeal = dashboard.health.mealsToday.length > 0;
  const hasCreatine = creatineStatus === "TAKEN" || creatineStatus === "DELAYED";
  const hasWeight = dashboard.health.weight.latest?.localDate === localDate;

  return Number(hasWater) + Number(hasMeal) + Number(hasCreatine) + Number(hasWeight);
}

function buildMantaRayMessage(dashboard: DashboardResponse | null) {
  if (!dashboard) return null;

  const now = getLocalNowParts(dashboard.profile.timezone);
  const endMinute = timeToMinutes(dashboard.profile.reminderEndTime);
  const isFirstActionOfDay = countLoggedHabitsToday(dashboard) === 0;
  const isLateDay = now.minuteOfDay >= Math.max(17 * 60, endMinute - 120);

  if (isFirstActionOfDay) return randomMantaMessage(mantaFirstActionMessages);
  if (isLateDay) return randomMantaMessage(mantaEveningMessages);
  return null;
}

export function useHydraCare(enabled = true) {
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [offlineQueueCount, setOfflineQueueCount] = useState(0);
  const [offlineMode, setOfflineMode] = useState(false);
  const [mantaRayRunId, setMantaRayRunId] = useState(0);
  const [mantaRayMessage, setMantaRayMessage] = useState<string | null>(null);
  const dashboardRef = useRef<DashboardResponse | null>(null);

  const triggerMantaRay = useCallback((message?: string | null) => {
    setMantaRayMessage(message ?? null);
    setMantaRayRunId((current) => current + 1);
  }, []);

  const persistAndSetDashboard = useCallback((data: DashboardResponse | null) => {
    dashboardRef.current = data;
    setDashboard(data);
    if (data) saveCachedDashboard(data);
  }, []);

  const refresh = useCallback(async (options?: { silent?: boolean }) => {
    const showFullSkeleton = !options?.silent || !dashboardRef.current;
    if (showFullSkeleton) setLoading(true);
    setError(null);
    try {
      const data = await loadDashboard();
      persistAndSetDashboard(data);
      setOfflineMode(false);
      setOfflineQueueCount(getOfflineQueue().length);
    } catch (err) {
      const cached = loadCachedDashboard();
      if (cached) {
        persistAndSetDashboard(cached);
        setOfflineMode(true);
        setSuccess("Modo offline: puedes seguir registrando. Se sincronizará al volver internet.");
      } else {
        const message = err instanceof Error ? err.message : "No se pudo cargar el dashboard.";
        if (message.toLowerCase().includes("perfil")) {
          persistAndSetDashboard(null);
        } else {
          setError(message);
        }
      }
    } finally {
      if (showFullSkeleton) setLoading(false);
    }
  }, [persistAndSetDashboard]);

  const queueOrRun = useCallback(
    async (type: HealthSyncAction["type"], payload: HealthSyncAction["payload"], onlineAction: () => Promise<unknown>, successMessage: string): Promise<boolean> => {
      const action = makeOfflineAction(type as never, payload as never);
      setSubmitting(true);
      setError(null);
      setSuccess(null);
      try {
        if (typeof navigator !== "undefined" && !navigator.onLine) throw new Error("offline");
        await onlineAction();
        await refresh({ silent: true });
        setSuccess(successMessage);
        return true;
      } catch (err) {
        if (!dashboard) {
          setError(err instanceof Error ? err.message : "No se pudo guardar.");
          return false;
        }
        enqueueOfflineAction(action);
        const next = applyOfflineAction(dashboard, action);
        persistAndSetDashboard(next);
        setOfflineMode(true);
        setOfflineQueueCount(getOfflineQueue().length);
        setSuccess("Guardado localmente. Se sincronizará cuando vuelva internet.");
        return true;
      } finally {
        setSubmitting(false);
      }
    },
    [dashboard, persistAndSetDashboard, refresh],
  );

  const syncPendingQueue = useCallback(async () => {
    const actions = getOfflineQueue();
    if (!actions.length || (typeof navigator !== "undefined" && !navigator.onLine)) return;
    try {
      const result = await syncHealthActions(actions);
      const failedIds = new Set(result.failed.map((item) => item.id).filter(Boolean));
      setOfflineQueue(actions.filter((action) => failedIds.has(action.id)));
      persistAndSetDashboard(result.dashboard);
      setOfflineQueueCount(getOfflineQueue().length);
      setOfflineMode(false);
      if (result.processed.length) setSuccess(`Sincronizados ${result.processed.length} cambios locales.`);
      if (result.failed.length) setError(`${result.failed.length} cambios no se pudieron sincronizar.`);
    } catch {
      setOfflineMode(true);
      setOfflineQueueCount(actions.length);
    }
  }, [persistAndSetDashboard]);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      persistAndSetDashboard(null);
      return;
    }
    void refresh();
  }, [enabled, refresh, persistAndSetDashboard]);

  useEffect(() => {
    if (!enabled) return;
    setOfflineQueueCount(getOfflineQueue().length);
    void syncPendingQueue();
    window.addEventListener("online", syncPendingQueue);
    return () => window.removeEventListener("online", syncPendingQueue);
  }, [enabled, syncPendingQueue]);

  const onboard = useCallback(async (payload: ProfilePayload) => {
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await saveProfile(payload);
      await refresh();
      setSuccess("Perfil guardado correctamente.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el perfil.");
    } finally {
      setSubmitting(false);
    }
  }, [refresh]);

  const quickAdd = useCallback(async (amountMl: number) => {
    const mantaMessage = buildMantaRayMessage(dashboard);
    const consumedBefore = dashboard?.summary.consumedTodayMl ?? 0;
    const goal = dashboard?.summary.goalMl ?? Number.MAX_SAFE_INTEGER;
    const crossedGoal = consumedBefore < goal && consumedBefore + amountMl >= goal;

    const saved = await queueOrRun(
      "hydration:add",
      { amountMl, source: "QUICK_ADD" },
      () => addHydrationLog(amountMl),
      `${amountMl} ml registrados.`,
    );

    if (saved) {
      triggerMantaRay(mantaMessage);
      if (crossedGoal) rewardGoalReached();
    }
  }, [dashboard, queueOrRun, triggerMantaRay]);

  const deleteWaterLog = useCallback(async (logId?: string) => {
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await deleteHydrationLog(logId);
      await refresh({ silent: true });
      setSuccess("Registro de agua eliminado.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar el registro de agua.");
    } finally {
      setSubmitting(false);
    }
  }, [refresh]);

  const undoLast = useCallback(async () => {
    const lastLog = dashboard?.todayLogs?.[0];
    await deleteWaterLog(lastLog?.id);
  }, [dashboard?.todayLogs, deleteWaterLog]);

  const addMeal = useCallback(async (payload: MealPayload) => {
    const mantaMessage = buildMantaRayMessage(dashboard);
    const saved = await queueOrRun("meal:add", payload, () => saveMealLog(payload), "Comida guardada.");
    if (saved) {
      triggerMantaRay(mantaMessage);
      rewardHealthyAction();
    }
  }, [dashboard, queueOrRun, triggerMantaRay]);

  const addWeight = useCallback(async (payload: WeightPayload) => {
    const mantaMessage = buildMantaRayMessage(dashboard);
    const saved = await queueOrRun("weight:add", payload, () => saveWeightLog(payload), "Peso guardado.");
    if (saved) triggerMantaRay(mantaMessage);
  }, [dashboard, queueOrRun, triggerMantaRay]);

  const deleteMeal = useCallback(async (mealId: string) => {
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await deleteMealLog(mealId);
      await refresh({ silent: true });
      setSuccess("Comida eliminada.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar la comida.");
    } finally {
      setSubmitting(false);
    }
  }, [refresh]);

  const deleteWeight = useCallback(async (weightId: string) => {
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await deleteWeightLog(weightId);
      await refresh({ silent: true });
      setSuccess("Registro de peso eliminado.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar el peso.");
    } finally {
      setSubmitting(false);
    }
  }, [refresh]);

  const deleteCreatine = useCallback(async (logId?: string) => {
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await deleteCreatineLog(logId);
      await refresh({ silent: true });
      setSuccess("Registro de creatina eliminado.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar la creatina.");
    } finally {
      setSubmitting(false);
    }
  }, [refresh]);

  const updateWeightTarget = useCallback(async (payload: WeightTargetPayload | null) => {
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      if (payload) {
        await saveWeightTarget(payload);
        setSuccess("Meta de peso guardada.");
      } else {
        await clearWeightTarget();
        setSuccess("Meta de peso eliminada.");
      }
      await refresh({ silent: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar la meta de peso.");
    } finally {
      setSubmitting(false);
    }
  }, [refresh]);

  const updateCreatineConfig = useCallback(async (payload: CreatineConfigPayload) => {
    await queueOrRun("creatine-config:update", payload, () => saveCreatineConfig(payload), "Configuración de creatina guardada.");
  }, [queueOrRun]);

  const addCreatineLog = useCallback(async (payload: CreatineLogPayload) => {
    const mantaMessage = buildMantaRayMessage(dashboard);
    const saved = await queueOrRun(
      "creatine-log:add",
      payload,
      () => saveCreatineLog(payload),
      payload.status === "TAKEN" ? "Creatina marcada como tomada." : "Creatina actualizada.",
    );

    if (saved) triggerMantaRay(mantaMessage);
    if (saved && payload.status === "TAKEN") rewardHealthyAction();
  }, [dashboard, queueOrRun, triggerMantaRay]);

  const resolvePendingHabit = useCallback(async (payload: PendingHabitUpdatePayload) => {
    const mantaMessage = buildMantaRayMessage(dashboard);
    const saved = await queueOrRun(
      "pending:update",
      payload,
      () => updatePendingHabit(payload),
      payload.status === "COMPLETED_LATE" ? "Pendiente completado." : "Pendiente omitido.",
    );

    if (saved && payload.status === "COMPLETED_LATE") {
      triggerMantaRay(mantaMessage);
      rewardHealthyAction();
    }
  }, [dashboard, queueOrRun, triggerMantaRay]);

  const enableNotifications = useCallback(async () => {
    if (!dashboard) return;
    if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      setError("Este navegador no soporta Web Push.");
      return;
    }
    if (Notification.permission === "denied") {
      setError("Las notificaciones están bloqueadas. Actívalas desde la configuración del navegador.");
      return;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setError("No se concedió permiso para enviar notificaciones.");
        return;
      }

      const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;

      const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!key) throw new Error("Falta NEXT_PUBLIC_VAPID_PUBLIC_KEY.");

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(key),
        });
      }

      const saved = await savePushSubscription(subscription);
      await refresh({ silent: true });
      setSuccess(`Notificaciones activas en este dispositivo. Dispositivos vinculados: ${saved.activeDevices}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron activar las notificaciones.");
    }
  }, [dashboard, refresh]);

  const testNotification = useCallback(async () => {
    setSubmitting(true);
    setError(null);
    try {
      const result = await sendPushTest();
      setSuccess(`Prueba enviada. Correctas: ${result.sent}. Fallidas: ${result.failed}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo enviar la notificación de prueba.");
    } finally {
      setSubmitting(false);
    }
  }, []);

  const resetProfile = useCallback(() => {
    persistAndSetDashboard(null);
    setSuccess("Puedes actualizar tu configuración.");
    setError(null);
  }, [persistAndSetDashboard]);

  const state = useMemo(
    () => ({ dashboard, loading, submitting, error, success, offlineMode, offlineQueueCount, mantaRayRunId, mantaRayMessage }),
    [dashboard, loading, submitting, error, success, offlineMode, offlineQueueCount, mantaRayRunId, mantaRayMessage],
  );

  return {
    ...state,
    onboard,
    refresh,
    quickAdd,
    undoLast,
    deleteWaterLog,
    addMeal,
    addWeight,
    deleteMeal,
    deleteWeight,
    deleteCreatine,
    updateWeightTarget,
    updateCreatineConfig,
    addCreatineLog,
    resolvePendingHabit,
    enableNotifications,
    testNotification,
    resetProfile,
    syncPendingQueue,
  };
}
