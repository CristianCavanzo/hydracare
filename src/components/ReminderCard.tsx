"use client";

type Props = {
  startTime: string;
  endTime: string;
  intervalMinutes: number;
  nextReminder: string;
  activeDevices: number;
  disabled?: boolean;
  onEnableNotifications: () => void;
  onSendTest: () => void;
};

export function ReminderCard({
  startTime,
  endTime,
  intervalMinutes,
  nextReminder,
  activeDevices,
  disabled,
  onEnableNotifications,
  onSendTest,
}: Props) {
  return (
    <div className="panel reminder-card">
      <div className="card-header-row">
        <div className="card-title">Recordatorios</div>
        <div className="soft-chip">Cada {intervalMinutes} min</div>
      </div>

      <div className="reminder-orbit">
        <div className="orbit-ring" />
        <div className="orbit-core">Próximo<br /><strong>{nextReminder}</strong></div>
      </div>

      <div className="time-range-row">
        <div className="time-chip">{startTime}</div>
        <div className="muted">— {intervalMinutes} min —</div>
        <div className="time-chip">{endTime}</div>
      </div>

      <p className="muted tiny device-note">
        Dispositivos vinculados: {activeDevices}. Para recibir alertas en otro celular o PC, inicia sesión allí y activa las notificaciones una vez.
      </p>

      <div className="action-row">
        <button type="button" className="secondary-btn" onClick={onEnableNotifications} disabled={disabled}>
          Activar en este dispositivo
        </button>
        <button type="button" className="ghost-btn" onClick={onSendTest} disabled={disabled}>
          Enviar prueba
        </button>
      </div>
    </div>
  );
}
