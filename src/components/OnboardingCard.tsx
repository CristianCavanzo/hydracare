"use client";

import { useMemo, useState } from "react";
import type { ActivityLevel, BiologicalSex, Gender } from "@/types/hydration";

const initialState = {
  name: "",
  weightKg: 70,
  biologicalSex: "PREFER_NOT_TO_SAY" as BiologicalSex,
  gender: "PREFER_NOT_TO_SAY" as Gender,
  activityLevel: "MEDIUM" as ActivityLevel,
  glassSizeMl: 250,
  reminderStartTime: "08:00",
  reminderEndTime: "20:00",
  reminderIntervalMinutes: 60,
  timezone: "America/Bogota",
  manualDailyGoalMl: "",
};

type Props = {
  loading?: boolean;
  onSubmit: (payload: {
    name?: string | null;
    weightKg: number;
    biologicalSex: BiologicalSex;
    gender: Gender;
    activityLevel: ActivityLevel;
    glassSizeMl: number;
    reminderStartTime: string;
    reminderEndTime: string;
    reminderIntervalMinutes: number;
    timezone: string;
    manualDailyGoalMl?: number | null;
  }) => Promise<void> | void;
};

export function OnboardingCard({ onSubmit, loading }: Props) {
  const [form, setForm] = useState(initialState);
  const estimatedGoal = useMemo(() => {
    const extra = form.activityLevel === "MEDIUM" ? 300 : form.activityLevel === "HIGH" ? 600 : 0;
    return Math.round(form.weightKg * 35 + extra);
  }, [form.activityLevel, form.weightKg]);

  return (
    <section className="screen-shell">
      <div className="hero-surface onboarding-shell">
        <div className="eyebrow">HydraCare</div>
        <h1 className="title-xl">Configura un hábito de hidratación sostenible.</h1>
        <p className="muted">
          La meta es una estimación general. Si hay cálculos renales, enfermedad renal u otra condición, la cantidad exacta debe definirla un profesional de salud.
        </p>
      </div>

      <form
        className="panel onboarding-grid"
        onSubmit={async (event) => {
          event.preventDefault();
          await onSubmit({
            name: form.name || null,
            weightKg: Number(form.weightKg),
            biologicalSex: form.biologicalSex,
            gender: form.gender,
            activityLevel: form.activityLevel,
            glassSizeMl: Number(form.glassSizeMl),
            reminderStartTime: form.reminderStartTime,
            reminderEndTime: form.reminderEndTime,
            reminderIntervalMinutes: Number(form.reminderIntervalMinutes),
            timezone: form.timezone,
            manualDailyGoalMl: form.manualDailyGoalMl ? Number(form.manualDailyGoalMl) : null,
          });
        }}
      >
        <div className="section-heading">Configuración personal</div>

        <label className="field">
          <span>Nombre</span>
          <input value={form.name} onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))} placeholder="Opcional" />
        </label>

        <label className="field">
          <span>Peso (kg)</span>
          <input type="number" min="20" max="250" value={form.weightKg} onChange={(e) => setForm((s) => ({ ...s, weightKg: Number(e.target.value) }))} />
        </label>

        <label className="field">
          <span>Sexo biológico</span>
          <select value={form.biologicalSex} onChange={(e) => setForm((s) => ({ ...s, biologicalSex: e.target.value as BiologicalSex }))}>
            <option value="MALE">Masculino</option>
            <option value="FEMALE">Femenino</option>
            <option value="PREFER_NOT_TO_SAY">Prefiero no decirlo</option>
          </select>
        </label>

        <label className="field">
          <span>Género</span>
          <select value={form.gender} onChange={(e) => setForm((s) => ({ ...s, gender: e.target.value as Gender }))}>
            <option value="MASCULINE">Masculino</option>
            <option value="FEMININE">Femenino</option>
            <option value="NON_BINARY">No binario</option>
            <option value="PREFER_NOT_TO_SAY">Prefiero no decirlo</option>
          </select>
        </label>

        <label className="field">
          <span>Nivel de actividad</span>
          <select value={form.activityLevel} onChange={(e) => setForm((s) => ({ ...s, activityLevel: e.target.value as ActivityLevel }))}>
            <option value="LOW">Bajo</option>
            <option value="MEDIUM">Medio</option>
            <option value="HIGH">Alto</option>
          </select>
        </label>

        <label className="field">
          <span>Tamaño de vaso frecuente</span>
          <select value={form.glassSizeMl} onChange={(e) => setForm((s) => ({ ...s, glassSizeMl: Number(e.target.value) }))}>
            <option value="150">150 ml</option>
            <option value="200">200 ml</option>
            <option value="250">250 ml</option>
            <option value="300">300 ml</option>
          </select>
        </label>

        <label className="field">
          <span>Inicio de recordatorios</span>
          <input type="time" value={form.reminderStartTime} onChange={(e) => setForm((s) => ({ ...s, reminderStartTime: e.target.value }))} />
        </label>

        <label className="field">
          <span>Fin de recordatorios</span>
          <input type="time" value={form.reminderEndTime} onChange={(e) => setForm((s) => ({ ...s, reminderEndTime: e.target.value }))} />
        </label>

        <label className="field">
          <span>Intervalo</span>
          <select value={form.reminderIntervalMinutes} onChange={(e) => setForm((s) => ({ ...s, reminderIntervalMinutes: Number(e.target.value) }))}>
            <option value="30">30 min</option>
            <option value="45">45 min</option>
            <option value="60">60 min</option>
            <option value="90">90 min</option>
            <option value="120">120 min</option>
          </select>
        </label>

        <label className="field field-full">
          <span>Zona horaria</span>
          <input value={form.timezone} onChange={(e) => setForm((s) => ({ ...s, timezone: e.target.value }))} placeholder="America/Bogota" />
        </label>

        <label className="field field-full">
          <span>Meta diaria manual (opcional)</span>
          <input type="number" min="500" max="6000" value={form.manualDailyGoalMl} onChange={(e) => setForm((s) => ({ ...s, manualDailyGoalMl: e.target.value }))} placeholder={`Sugerida: ${estimatedGoal}`} />
        </label>

        <div className="estimate-card field-full">
          <div>
            <div className="muted tiny">Meta diaria sugerida</div>
            <div className="estimate-value">{estimatedGoal} ml</div>
          </div>
          <div className="muted estimate-copy">Peso × 35 ml + ajuste por actividad.</div>
        </div>

        <button className="primary-btn field-full" disabled={loading} type="submit">
          {loading ? "Guardando..." : "Crear mi espacio de hidratación"}
        </button>
      </form>
    </section>
  );
}
