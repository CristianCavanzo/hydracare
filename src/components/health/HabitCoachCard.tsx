"use client";

import type { DashboardResponse } from "@/types/hydration";
import type { HealthTab } from "../BottomNav";

type Props = {
  data: DashboardResponse;
  disabled?: boolean;
  onSelectTab: (tab: HealthTab) => void;
};

type StepState = "done" | "active" | "waiting";

type HabitStep = {
  label: string;
  detail: string;
  state: StepState;
  tab: HealthTab;
  actionLabel: string;
};

function getLocalHour(timezone: string) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hour: "2-digit",
    hourCycle: "h23",
  });
  const hour = formatter.formatToParts(new Date()).find((part) => part.type === "hour")?.value ?? "0";
  return Number(hour);
}

function buildMealDetail(count: number) {
  if (count > 1) return `${count} comidas registradas`;
  if (count === 1) return "1 comida registrada";
  return "Registra al menos una comida con macros";
}

function creatineCompleted(data: DashboardResponse) {
  const status = data.health.creatine.todayLog?.status;
  return status === "TAKEN" || status === "DELAYED";
}

function weeklyConsistency(data: DashboardResponse) {
  const creatineEnabled = data.profile.creatineConfig?.enabled ?? false;
  const dailyTarget = creatineEnabled ? 3 : 2;
  const completed = data.health.weeklyActivity.reduce((sum, day) => {
    const water = day.waterMl > 0 ? 1 : 0;
    const meal = day.mealsCount > 0 ? 1 : 0;
    const creatine = creatineEnabled && day.creatineStatus === "TAKEN" ? 1 : 0;
    return sum + water + meal + creatine;
  }, 0);

  return Math.round((completed / Math.max(1, dailyTarget * data.health.weeklyActivity.length)) * 100);
}

export function HabitCoachCard({ data, disabled, onSelectTab }: Props) {
  const hour = getLocalHour(data.profile.timezone);
  const waterDone = data.summary.percentage >= 100;
  const waterStarted = data.summary.consumedTodayMl > 0;
  const mealCount = data.health.mealsToday.length;
  const mealDone = mealCount > 0;
  const creatineEnabled = data.profile.creatineConfig?.enabled ?? false;
  const creatineDone = creatineCompleted(data);
  const pendingCount = data.health.pendingHabits.length;
  const consistency = weeklyConsistency(data);

  const steps: HabitStep[] = [
    {
      label: "Agua",
      detail: waterDone ? "Meta de hoy completa" : waterStarted ? `${data.summary.percentage}% de la meta` : "Primer vaso pendiente",
      state: waterDone ? "done" : waterStarted ? "active" : "waiting",
      tab: "water",
      actionLabel: "Agua",
    },
    {
      label: "Comida",
      detail: buildMealDetail(mealCount),
      state: mealDone ? "done" : hour >= 10 ? "active" : "waiting",
      tab: "meals",
      actionLabel: "Comida",
    },
    {
      label: "Creatina",
      detail: !creatineEnabled ? "Configura el recordatorio" : creatineDone ? "Registrada hoy" : "Pendiente de marcar",
      state: creatineEnabled && creatineDone ? "done" : creatineEnabled ? "active" : "waiting",
      tab: "creatine",
      actionLabel: creatineEnabled ? "Creatina" : "Configurar",
    },
  ];

  const nextAction = (() => {
    if (pendingCount > 0) return `Cierra ${pendingCount} pendiente${pendingCount === 1 ? "" : "s"} para dejar el dia limpio.`;
    if (!mealDone && hour >= 10) return "Registra la comida mas reciente, aunque sea con una estimacion simple.";
    if (creatineEnabled && !creatineDone) return "Marca la creatina cuando corresponda y refuerza la rutina.";
    if (!waterDone) return "Toma agua ahora y haz que el siguiente registro sea facil.";
    return "Dia solido. Mantente en modo mantenimiento, sin perseguir perfeccion.";
  })();

  return (
    <section className="panel health-card habit-coach-card">
      <div className="card-header-row">
        <div>
          <div className="card-title">Plan de habitos</div>
          <div className="muted tiny">Agua, comida y creatina</div>
        </div>
        <div className="soft-chip">{consistency}% semanal</div>
      </div>

      <div className="habit-coach-focus">
        <span>Ahora</span>
        <strong>{nextAction}</strong>
      </div>

      <div className="habit-coach-steps">
        {steps.map((step) => (
          <button
            type="button"
            className={`habit-step ${step.state}`}
            disabled={disabled}
            onClick={() => onSelectTab(step.tab)}
            key={step.label}
          >
            <span className="habit-step-dot" aria-hidden="true" />
            <span>
              <strong>{step.label}</strong>
              <small>{step.detail}</small>
            </span>
            <em>{step.actionLabel}</em>
          </button>
        ))}
      </div>
    </section>
  );
}
