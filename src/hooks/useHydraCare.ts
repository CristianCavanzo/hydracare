"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { DashboardResponse, ProfilePayload } from "@/types/hydration";
import { addHydrationLog, deleteHydrationLog, loadDashboard, saveProfile, savePushSubscription, sendPushTest } from "@/lib/frontend";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let index = 0; index < rawData.length; index += 1) outputArray[index] = rawData.charCodeAt(index);
  return outputArray;
}

export function useHydraCare(enabled = true) {
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await loadDashboard();
      setDashboard(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : "No se pudo cargar el dashboard.";
      if (message.toLowerCase().includes("perfil")) {
        setDashboard(null);
      } else {
        setError(message);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      setDashboard(null);
      return;
    }
    void refresh();
  }, [enabled, refresh]);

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
    setSubmitting(true);
    setError(null);
    try {
      await addHydrationLog(amountMl);
      await refresh();
      setSuccess(`${amountMl} ml registrados.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo registrar el agua.");
    } finally {
      setSubmitting(false);
    }
  }, [refresh]);

  const undoLast = useCallback(async () => {
    setSubmitting(true);
    setError(null);
    try {
      const lastLog = dashboard?.todayLogs?.[0];
      await deleteHydrationLog(lastLog?.id);
      await refresh();
      setSuccess("Último registro eliminado.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar el registro.");
    } finally {
      setSubmitting(false);
    }
  }, [dashboard?.todayLogs, refresh]);

  const enableNotifications = useCallback(async () => {
    if (!dashboard) return;
    if (!('Notification' in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) {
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
      await refresh();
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
    setDashboard(null);
    setSuccess("Puedes actualizar tu configuración.");
    setError(null);
  }, []);

  const state = useMemo(() => ({ dashboard, loading, submitting, error, success }), [dashboard, loading, submitting, error, success]);

  return { ...state, onboard, refresh, quickAdd, undoLast, enableNotifications, testNotification, resetProfile };
}
