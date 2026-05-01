"use client";

import { useId } from "react";

type Point = {
  label: string;
  totalMl: number;
};

type Props = {
  data: Point[];
};

export function WeeklyTrendChart({ data }: Props) {
  const gradientId = useId();
  const lineId = useId();
  const width = 560;
  const height = 220;
  const paddingX = 22;
  const paddingTop = 20;
  const paddingBottom = 34;

  const safeData = data.length ? data : [{ label: "Hoy", totalMl: 0 }];
  const max = Math.max(...safeData.map((item) => item.totalMl), 1);

  const stepX =
    safeData.length > 1
      ? (width - paddingX * 2) / (safeData.length - 1)
      : width - paddingX * 2;

  const points = safeData.map((item, index) => {
    const x = paddingX + index * stepX;
    const y = paddingTop + (1 - item.totalMl / max) * (height - paddingTop - paddingBottom);
    return { ...item, x, y };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");
  const areaPath = `
    M ${points[0].x} ${height - paddingBottom}
    L ${points.map((p) => `${p.x} ${p.y}`).join(" L ")}
    L ${points[points.length - 1].x} ${height - paddingBottom}
    Z
  `;

  return (
    <div className="chart-surface">
      <svg viewBox={`0 0 ${width} ${height}`} className="trend-chart" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(124,156,255,0.35)" />
            <stop offset="100%" stopColor="rgba(124,156,255,0)" />
          </linearGradient>
          <linearGradient id={lineId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#7c9cff" />
            <stop offset="50%" stopColor="#67e8f9" />
            <stop offset="100%" stopColor="#8b5cf6" />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75, 1].map((step) => {
          const y = paddingTop + (1 - step) * (height - paddingTop - paddingBottom);
          return (
            <line
              key={step}
              x1={paddingX}
              y1={y}
              x2={width - paddingX}
              y2={y}
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray="4 8"
            />
          );
        })}

        <path d={areaPath} fill={`url(#${gradientId})`} />
        <polyline
          fill="none"
          stroke={`url(#${lineId})`}
          strokeWidth="4"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polyline}
        />

        {points.map((point) => (
          <g key={`${point.label}-${point.totalMl}`}>
            <circle cx={point.x} cy={point.y} r="5" fill="#0b0f18" stroke="#7c9cff" strokeWidth="3" />
            <text x={point.x} y={height - 10} textAnchor="middle" fill="#94a3b8" fontSize="12">
              {point.label}
            </text>
          </g>
        ))}
      </svg>

      <div className="chart-caption">
        {safeData.map((item) => (
          <div key={`${item.label}-${item.totalMl}`}>
            <span>{item.label}</span>
            <strong>{item.totalMl.toLocaleString("es-CO")} ml</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
