"use client";

type Props = {
  consumedMl: number;
  goalMl: number;
  remainingMl: number;
  percentage: number;
};

export function ProgressHero({ consumedMl, goalMl, remainingMl, percentage }: Props) {
  const angle = Math.max(0, Math.min(100, percentage));
  return (
    <div className="progress-hero panel">
      <div className="headline-row">
        <div className="back-pill">←</div>
        <div className="headline-center">Hidratación</div>
        <div className="back-pill">🔔</div>
      </div>

      <div className="progress-copy">
        <div className="drop-icon">💧</div>
        <div className="progress-amount">{consumedMl.toLocaleString("es-CO")} <span>ml</span></div>
        <div className="muted">Te faltan {remainingMl.toLocaleString("es-CO")} ml para hoy</div>
      </div>

      <div className="range-tabs">
        <button type="button">1d</button>
        <button type="button">1s</button>
        <button type="button">1m</button>
        <button type="button">1a</button>
        <button type="button" className="active">Total</button>
      </div>

      <div className="ring-row">
        <div className="ring-wrap" style={{ ["--progress" as string]: `${angle}%` }}>
          <div className="ring-core">
            <strong>{consumedMl}</strong>
            <span>/{goalMl} ml</span>
          </div>
        </div>
      </div>
    </div>
  );
}
