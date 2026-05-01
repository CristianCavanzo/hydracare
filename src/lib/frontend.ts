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

export async function apiPost<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok || !data.ok) throw new Error(data?.error?.message || "La solicitud falló.");
  return data.data as T;
}

export async function apiPatch<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok || !data.ok) throw new Error(data?.error?.message || "La solicitud falló.");
  return data.data as T;
}

export async function apiDelete<T>(url: string): Promise<T> {
  const response = await fetch(url, { method: "DELETE" });
  const data = await response.json();
  if (!response.ok || !data.ok) throw new Error(data?.error?.message || "No se pudo eliminar.");
  return data.data as T;
}

export async function apiGet<T>(url: string): Promise<T> {
  const response = await fetch(url);
  const data = await response.json();
  if (!response.ok || !data.ok) throw new Error(data?.error?.message || "La solicitud falló.");
  return data.data as T;
}

export async function saveProfile(payload: ProfilePayload) {
  return apiPost<{ profile: { id: string } }>("/api/profile", payload);
}

export async function loadDashboard() {
  return apiGet<DashboardResponse>("/api/dashboard");
}

export async function addHydrationLog(amountMl: number) {
  return apiPost<{ log: { id: string } }>("/api/hydration/log", { amountMl, source: "QUICK_ADD" });
}

export async function deleteHydrationLog(logId?: string) {
  const params = new URLSearchParams();
  if (logId) params.set("logId", logId);
  const suffix = params.toString() ? `?${params.toString()}` : "";
  return apiDelete<{ deletedLog: { id: string; amountMl: number } }>(`/api/hydration/log${suffix}`);
}

export async function saveMealLog(payload: MealPayload) {
  return apiPost<{ meal: { id: string } }>("/api/meals", payload);
}

export async function deleteMealLog(mealId: string) {
  return apiDelete<{ deletedMeal: { id: string; mealName: string } }>(`/api/meals?mealId=${encodeURIComponent(mealId)}`);
}

export async function saveWeightLog(payload: WeightPayload) {
  return apiPost<{ weight: { id: string } }>("/api/weight", payload);
}

export async function deleteWeightLog(weightId: string) {
  return apiDelete<{ deletedWeight: { id: string; weight: number; unit: string } }>(`/api/weight?weightId=${encodeURIComponent(weightId)}`);
}

export async function saveWeightTarget(payload: WeightTargetPayload) {
  return apiPost<{ target: { targetWeight: number; targetWeightKg: number } }>("/api/weight/target", payload);
}

export async function clearWeightTarget() {
  const response = await fetch("/api/weight/target", { method: "DELETE" });
  const data = await response.json();
  if (!response.ok || !data.ok) throw new Error(data?.error?.message || "No se pudo quitar la meta.");
  return data.data as { target: null };
}

export async function saveCreatineConfig(payload: CreatineConfigPayload) {
  return apiPost<{ config: { id: string } }>("/api/creatine/config", payload);
}

export async function saveCreatineLog(payload: CreatineLogPayload) {
  return apiPost<{ log: { id: string } }>("/api/creatine/log", payload);
}

export async function deleteCreatineLog(logId?: string) {
  const params = new URLSearchParams();
  if (logId) params.set("logId", logId);
  const suffix = params.toString() ? `?${params.toString()}` : "";
  return apiDelete<{ deletedLog: { id: string; status: string } }>(`/api/creatine/log${suffix}`);
}

export async function updatePendingHabit(payload: PendingHabitUpdatePayload) {
  return apiPatch<{ pending: { id: string } }>("/api/pending-habits", payload);
}

export async function syncHealthActions(actions: HealthSyncAction[]) {
  return apiPost<{ processed: string[]; failed: Array<{ id: string | null; reason: string }>; dashboard: DashboardResponse }>("/api/health/sync", { actions });
}

export async function savePushSubscription(subscription: PushSubscription) {
  return apiPost<{ subscription: { id: string }; activeDevices: number }>("/api/reminders/subscribe", { subscription });
}

export async function sendPushTest() {
  return apiPost<{ sent: number; failed: number }>("/api/reminders/test", {});
}
