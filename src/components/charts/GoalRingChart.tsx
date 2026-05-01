"use client";

import { useId } from "react";

type Props = {
  percentage: number;
  consumedMl: number;
  goalMl: number;
};

export function GoalRingChart({ percentage, consumedMl, goalMl }: Props) {
  const gradientId = useId();
  const normalized = Math.max(0, Math.min(percentage, 100));
  const radius = 82;
  const stroke = 16;
  const size = 220;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (normalized / 100) * circumference;

  return (
    <div className="goal-ring-card">
      <svg viewBox={`0 0 ${size} ${size}`} className="goal-ring-svg" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#7c9cff" />
            <stop offset="50%" stopColor="#67e8f9" />
            <stop offset="100%" stopColor="#8b5cf6" />
          </linearGradient>
        </defs>

        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>

      <div className="goal-ring-center">
        <span className="eyebrow">Meta diaria</span>
        <strong>{Math.round(normalized)}%</strong>
        <div className="goal-ring-meta">
          <span>{consumedMl.toLocaleString("es-CO")} ml</span>
          <small>de {goalMl.toLocaleString("es-CO")} ml</small>
        </div>
      </div>
    </div>
  );
}
