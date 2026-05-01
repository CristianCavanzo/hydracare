"use client";

import { useEffect, useState } from "react";
import type { CreatineConfigPayload, CreatineLogPayload, DashboardResponse } from "@/types/hydration";

type Props = {
  data: DashboardResponse["health"]["creatine"];
  disabled?: boolean;
  onSaveConfig: (payload: CreatineConfigPayload) => void;
  onSaveLog: (payload: CreatineLogPayload) => void;
  onDeleteLog?: (logId?: string) => void;
};

export function CreatineCard({ data, disabled, onSaveConfig, onSaveLog, onDeleteLog }: Props) {
  const [enabled, setEnabled] = useState(data.config?.enabled ?? false);
  const [reminderTime, setReminderTime] = useState(data.config?.reminderTime ?? "09:00");
  const [doseText, setDoseText] = useState(data.config?.doseText ?? "5g");
  const [notes, setNotes] = useState(data.config?.notes ?? "");
  const [dailyNote, setDailyNote] = useState("");

  useEffect(() => {
    setEnabled(data.config?.enabled ?? false);
    setReminderTime(data.config?.reminderTime ?? "09:00");
    setDoseText(data.config?.doseText ?? "5g");
    setNotes(data.config?.notes ?? "");
  }, [data.config]);

  return (
    <div className="panel health-card">
      <div className="card-header-row">
        <div>
          <div className="card-title">Creatina</div>
          <div className="muted tiny">Solo registra y recuerda lo que tú configures</div>
        </div>
        <div className="soft-chip">{data.todayLog?.status === "TAKEN" ? "Tomada" : enabled ? "Activa" : "Inactiva"}</div>
      </div>

      <div className="compact-form two-cols">
        <label className="field toggle-field"><span>Recordatorio</span><input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /></label>
        <label className="field"><span>Hora</span><input type="time" value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} /></label>
        <label className="field"><span>Dosis opcional</span><input value={doseText} onChange={(e) => setDoseText(e.target.value)} placeholder="Ej: 3g o 5g" /></label>
        <label className="field"><span>Frecuencia</span><input value="Diaria" disabled /></label>
        <label className="field field-full"><span>Notas</span><input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Opcional" /></label>
        <button className="secondary-btn field-full" type="button" disabled={disabled} onClick={() => onSaveConfig({ enabled, reminderTime, doseText: doseText || null, frequency: "DAILY", notes: notes || null })}>Guardar configuración</button>
      </div>

      {data.todayLog ? (
        <div className="record-row has-delete creatine-current-log">
          <div className="record-badge">✓</div>
          <div className="record-copy">
            <div>Registro de hoy</div>
            <div className="muted tiny">Estado: {data.todayLog.status.toLowerCase()}{data.todayLog.doseText ? ` · ${data.todayLog.doseText}` : ""}</div>
          </div>
          {onDeleteLog ? (
            <button type="button" className="record-delete" disabled={disabled} onClick={() => onDeleteLog(data.todayLog?.id)}>
              Eliminar
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="creatine-actions">
        <input value={dailyNote} onChange={(e) => setDailyNote(e.target.value)} placeholder="Nota del día opcional" />
        <button className="primary-btn" disabled={disabled} onClick={() => { onSaveLog({ status: "TAKEN", doseText, note: dailyNote || null }); setDailyNote(""); }}>Marcar tomada</button>
        <button className="ghost-btn" disabled={disabled} onClick={() => onSaveLog({ status: "SKIPPED", doseText, note: dailyNote || null })}>Omitir hoy</button>
      </div>

      <p className="muted tiny device-note">HydraCare no recomienda dosis ni suplementación. Solo registra la configuración que tú decidas.</p>
    </div>
  );
}
