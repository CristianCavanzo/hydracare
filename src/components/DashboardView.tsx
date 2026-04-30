"use client";

import type { DashboardResponse } from "@/types/hydration";
import { BottomNav } from "./BottomNav";
import { ProgressHero } from "./ProgressHero";
import { QuickAdd } from "./QuickAdd";
import { RecordsCard } from "./RecordsCard";
import { ReminderCard } from "./ReminderCard";
import { WeeklyBars } from "./WeeklyBars";

type Props = {
  data: DashboardResponse;
  busy?: boolean;
  onQuickAdd: (amount: number) => void;
  onUndo: () => void;
  onEnableNotifications: () => void;
  onSendTest: () => void;
  onResetProfile: () => void;
};

export function DashboardView({ data, busy, onQuickAdd, onUndo, onEnableNotifications, onSendTest, onResetProfile }: Props) {
  return (
    <section className="screen-shell dashboard-shell">
      <header className="hero-banner panel">
        <div>
          <div className="muted tiny">Buen día</div>
          <h1>{data.profile.name ?? "Usuario HydraCare"}</h1>
          <p className="muted">Seguimiento simple, recordatorios inteligentes y progreso claro.</p>
        </div>
        <button className="icon-button" onClick={onResetProfile} type="button" aria-label="Editar perfil">✎</button>
      </header>

      <ProgressHero
        consumedMl={data.summary.consumedTodayMl}
        goalMl={data.summary.goalMl}
        remainingMl={data.summary.remainingMl}
        percentage={data.summary.percentage}
      />

      <QuickAdd defaultGlassMl={data.profile.glassSizeMl} disabled={busy} onQuickAdd={onQuickAdd} onUndo={onUndo} />

      <WeeklyBars data={data.weekly} />

      <ReminderCard
        startTime={data.profile.reminderStartTime}
        endTime={data.profile.reminderEndTime}
        intervalMinutes={data.profile.reminderIntervalMinutes}
        nextReminder={data.summary.nextReminder}
        activeDevices={data.profile.activePushDevices}
        disabled={busy}
        onEnableNotifications={onEnableNotifications}
        onSendTest={onSendTest}
      />

      <RecordsCard timezone={data.profile.timezone} records={data.todayLogs} />

      <div className="health-note panel">
        <div className="card-title">Nota importante</div>
        <p className="muted">{data.summary.disclaimer}</p>
      </div>

      <BottomNav />
    </section>
  );
}
