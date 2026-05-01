"use client";

import type { DashboardResponse } from "@/types/hydration";

type Props = { data: DashboardResponse["health"] };

export function StreakCard({ data }: Props) {
  return (
    <div className="panel health-card streak-card">
      <div className="card-header-row">
        <div>
          <div className="card-title">Racha saludable</div>
          <div className="muted tiny">Cuenta con agua, comida, peso o creatina tomada</div>
        </div>
        <div className="soft-chip">Mejor: {data.streak.best}d</div>
      </div>
      <div className="streak-main">
        <strong>{data.streak.current}</strong>
        <span>días</span>
      </div>
      <p className="muted">{data.streak.message}</p>
      <div className="weekly-health-grid">
        {data.weeklyActivity.map((day) => (
          <div className={day.completedHabits > 0 ? "health-day active" : "health-day"} key={day.date}>
            <span>{day.label}</span>
            <strong>{day.completedHabits}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
