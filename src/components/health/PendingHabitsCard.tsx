"use client";

import type { DashboardResponse, PendingHabitUpdatePayload } from "@/types/hydration";
import { getTimeLabel } from "@/lib/time";

type Props = {
  timezone: string;
  pending: DashboardResponse["health"]["pendingHabits"];
  disabled?: boolean;
  onResolve: (payload: PendingHabitUpdatePayload) => void;
};

function delayLabel(dueAt: string) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(dueAt).getTime()) / 60000));
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export function PendingHabitsCard({ timezone, pending, disabled, onResolve }: Props) {
  return (
    <div className="panel health-card">
      <div className="card-header-row">
        <div>
          <div className="card-title">Pendientes</div>
          <div className="muted tiny">Recordatorios no confirmados</div>
        </div>
        <div className="soft-chip">{pending.length}</div>
      </div>
      <div className="health-list">
        {pending.length === 0 ? (
          <div className="empty-state">Sin pendientes. Buen control.</div>
        ) : (
          pending.map((item) => (
            <div className="pending-row" key={item.id}>
              <div className="record-badge">{item.type === "WATER" ? "💧" : "●"}</div>
              <div className="record-copy">
                <div>{item.type === "WATER" ? "Agua pendiente" : "Creatina pendiente"}</div>
                <div className="muted tiny">Aviso: {getTimeLabel(item.originalReminderAt, timezone)} · Retraso: {delayLabel(item.dueAt)}</div>
              </div>
              <div className="mini-actions">
                <button className="secondary-btn compact" disabled={disabled} onClick={() => onResolve({ id: item.id, status: "COMPLETED_LATE" })}>Completar</button>
                <button className="ghost-btn compact" disabled={disabled} onClick={() => onResolve({ id: item.id, status: "SKIPPED" })}>Omitir</button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
