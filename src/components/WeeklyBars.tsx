"use client";

type Props = {
  data: Array<{ date?: string; label: string; totalMl: number }>;
};

export function WeeklyBars({ data }: Props) {
  const max = Math.max(...data.map((item) => item.totalMl), 1);

  return (
    <div className="panel chart-card">
      <div className="card-header-row">
        <div>
          <div className="card-title">Estadísticas</div>
          <div className="muted tiny">Progreso semanal</div>
        </div>
        <div className="soft-chip">Esta semana</div>
      </div>

      <div className="bars-grid">
        {data.map((item) => {
          const height = Math.max(14, Math.round((item.totalMl / max) * 160));
          return (
            <div key={item.date ?? item.label} className="bar-col">
              <div className="bar-track">
                <div className="bar-fill" style={{ height }} />
              </div>
              <span>{item.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
