"use client";

import { useMemo, useState } from "react";
import type { DashboardResponse, WeightPayload, WeightTargetPayload, WeightUnit } from "@/types/hydration";
import { getTimeLabel } from "@/lib/time";

type Props = {
  timezone: string;
  weight: DashboardResponse["health"]["weight"];
  disabled?: boolean;
  onSave: (payload: WeightPayload) => void;
  onDeleteWeight?: (weightId: string) => void;
  onSaveTarget: (payload: WeightTargetPayload | null) => void;
};

function signed(value: number | null) {
  if (value === null) return "Sin comparación";
  return `${value > 0 ? "+" : ""}${value.toFixed(2)} kg`;
}

function absKg(value: number | null) {
  if (value === null) return "Sin datos";
  return `${Math.abs(value).toFixed(2)} kg`;
}

function directionText(target: DashboardResponse["health"]["weight"]["target"]) {
  if (!target || target.remainingKg === null) return "Configura una meta para ver avance.";
  if (Math.abs(target.remainingKg) <= 0.25) return "Ya estás en el rango de tu meta.";
  if (target.remainingKg < 0) return `Distancia a meta: ${absKg(target.remainingKg)} menos.`;
  return `Distancia a meta: ${absKg(target.remainingKg)} más.`;
}

function projectionText(target: DashboardResponse["health"]["weight"]["target"]) {
  if (!target) return "Sin meta configurada.";
  if (target.estimatedWeeks === null) return "Aún no hay tendencia suficiente para proyectar semanas.";
  return `Proyección: ${target.estimatedWeeks} semana${target.estimatedWeeks === 1 ? "" : "s"} si la tendencia continúa.`;
}

export function WeightTrackerCard({ timezone, weight, disabled, onSave, onDeleteWeight, onSaveTarget }: Props) {
  const [value, setValue] = useState(weight.latest?.weight ?? "");
  const [unit, setUnit] = useState<WeightUnit>(weight.latest?.unit ?? "KG");
  const [note, setNote] = useState("");
  const [targetWeight, setTargetWeight] = useState(weight.target?.targetWeight ?? "");
  const [targetUnit, setTargetUnit] = useState<WeightUnit>(weight.target?.targetWeightUnit ?? weight.latest?.unit ?? "KG");

  const targetMeta = useMemo(() => {
    if (!weight.target) {
      return [
        { label: "Actual", value: weight.latest ? `${weight.latest.weight} ${weight.latest.unit.toLowerCase()}` : "—" },
        { label: "Objetivo", value: "Sin meta" },
        { label: "Avance", value: "0%" },
      ];
    }

    return [
      { label: "Objetivo", value: `${weight.target.targetWeight} ${weight.target.targetWeightUnit.toLowerCase()}` },
      { label: "Distancia", value: absKg(weight.target.remainingKg) },
      { label: "Avance", value: weight.target.progressPercentage === null ? "—" : `${weight.target.progressPercentage}%` },
    ];
  }, [weight.latest, weight.target]);

  return (
    <div className="panel health-card weight-card">
      <div className="card-header-row">
        <div>
          <div className="card-title">Peso corporal</div>
          <div className="muted tiny">Seguimiento de salud, sin presión estética</div>
        </div>
        <div className="soft-chip">{weight.latest ? `${weight.latest.weight} ${weight.latest.unit.toLowerCase()}` : "Sin datos"}</div>
      </div>

      <div className="metric-grid roomy-metrics">
        <div><span>Último</span><strong>{weight.latest ? `${weight.latest.weight} ${weight.latest.unit.toLowerCase()}` : "—"}</strong></div>
        <div><span>Cambio</span><strong>{signed(weight.changeKg)}</strong></div>
        <div><span>Tendencia 7d</span><strong>{signed(weight.weeklyTrendKg)}</strong></div>
      </div>

      <section className="weight-target-card">
        <div className="target-copy">
          <div>
            <div className="premium-eyebrow">Meta de peso</div>
            <h3>Objetivo gradual</h3>
            <p>{weight.target?.statusLabel ?? "Define un peso deseado y revisa cuánto falta con base en tu historial."}</p>
          </div>
          <div className="target-pill">{projectionText(weight.target)}</div>
        </div>

        <div className="metric-grid target-metrics">
          {targetMeta.map((item) => (
            <div key={item.label}><span>{item.label}</span><strong>{item.value}</strong></div>
          ))}
        </div>

        <div className="target-progress" aria-label="Avance de meta de peso">
          <div style={{ width: `${weight.target?.progressPercentage ?? 0}%` }} />
        </div>
        <div className="muted tiny">{directionText(weight.target)}</div>

        <div className="compact-form target-form">
          <label className="field"><span>Peso deseado</span><input type="number" min="20" step="0.1" value={targetWeight} onChange={(e) => setTargetWeight(e.target.value)} placeholder="Ej: 65" /></label>
          <label className="field"><span>Unidad</span><select value={targetUnit} onChange={(e) => setTargetUnit(e.target.value as WeightUnit)}><option value="KG">kg</option><option value="LB">lb</option></select></label>
          <button
            className="secondary-btn field-full"
            type="button"
            disabled={disabled || !targetWeight}
            onClick={() => onSaveTarget({ targetWeight: Number(targetWeight), unit: targetUnit })}
          >Guardar meta</button>
          {weight.target ? (
            <button className="ghost-btn field-full" type="button" disabled={disabled} onClick={() => { setTargetWeight(""); onSaveTarget(null); }}>
              Quitar meta
            </button>
          ) : null}
        </div>
      </section>

      <div className="compact-form two-cols weight-log-form">
        <label className="field"><span>Peso</span><input type="number" min="20" step="0.1" value={value} onChange={(e) => setValue(e.target.value)} /></label>
        <label className="field"><span>Unidad</span><select value={unit} onChange={(e) => setUnit(e.target.value as WeightUnit)}><option value="KG">kg</option><option value="LB">lb</option></select></label>
        <label className="field field-full"><span>Nota opcional</span><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej: medición en ayunas" /></label>
        <button className="primary-btn field-full" type="button" disabled={disabled || !value} onClick={() => { onSave({ weight: Number(value), unit, note: note || null }); setNote(""); }}>Guardar peso</button>
      </div>

      <div className="health-list compact-history">
        {weight.history.length === 0 ? <div className="empty-state">Sin historial de peso.</div> : weight.history.slice(0, 5).map((item) => (
          <div className="record-row has-delete" key={item.id}>
            <div className="record-badge">⚖️</div>
            <div className="record-copy"><div>{getTimeLabel(item.loggedAt, timezone)}</div><div className="muted tiny">{item.localDate}{item.note ? ` · ${item.note}` : ""}</div></div>
            <div className="record-amount">{item.weight} {item.unit.toLowerCase()}</div>
            {onDeleteWeight ? (
              <button type="button" className="record-delete" disabled={disabled} onClick={() => onDeleteWeight(item.id)} aria-label={`Eliminar peso ${item.weight} ${item.unit.toLowerCase()}`}>
                Eliminar
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
