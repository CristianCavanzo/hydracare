import type { DashboardResponse, ProfilePayload } from "@/types/hydration";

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
  const response = await fetch(`/api/hydration/log${suffix}`, { method: "DELETE" });
  const data = await response.json();
  if (!response.ok || !data.ok) throw new Error(data?.error?.message || "No se pudo eliminar.");
  return data.data;
}

export async function savePushSubscription(subscription: PushSubscription) {
  return apiPost<{ subscription: { id: string }; activeDevices: number }>("/api/reminders/subscribe", { subscription });
}

export async function sendPushTest() {
  return apiPost<{ sent: number; failed: number }>("/api/reminders/test", {});
}
