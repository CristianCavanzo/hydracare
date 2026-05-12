"use client";

import { useMemo, useState } from "react";
import type {
  CreatineConfigPayload,
  CreatineLogPayload,
  DashboardResponse,
  MealPayload,
  PendingHabitUpdatePayload,
  WeightPayload,
  WeightTargetPayload,
} from "@/types/hydration";
import { BottomNav, type HealthTab } from "./BottomNav";
import { QuickAdd } from "./QuickAdd";
import { RecordsCard } from "./RecordsCard";
import { ReminderCard } from "./ReminderCard";
import { CreatineCard } from "./health/CreatineCard";
import { MealTrackerCard } from "./health/MealTrackerCard";
import { PendingHabitsCard } from "./health/PendingHabitsCard";
import { StreakCard } from "./health/StreakCard";
import { WeeklyReportCard } from "./health/WeeklyReportCard";
import { WeightTrackerCard } from "./health/WeightTrackerCard";
import { HabitCoachCard } from "./health/HabitCoachCard";
import { GoalRingChart } from "./charts/GoalRingChart";
import { WeeklyTrendChart } from "./charts/WeeklyTrendChart";
import { HabitActivityChart } from "./charts/HabitActivityChart";
import { MantaRayThreeSwim } from "./MantaRayThreeSwim";

type Props = {
  data: DashboardResponse;
  busy?: boolean;
  offlineMode?: boolean;
  offlineQueueCount?: number;
  waterAnimationKey?: number;
  waterAnimationMessage?: string | null;
  onQuickAdd: (amount: number) => void;
  onUndo: () => void;
  onDeleteWaterLog: (logId?: string) => void;
  onAddMeal: (payload: MealPayload) => void;
  onAddWeight: (payload: WeightPayload) => void;
  onDeleteMeal: (mealId: string) => void;
  onDeleteWeight: (weightId: string) => void;
  onDeleteCreatine: (logId?: string) => void;
  onSaveWeightTarget: (payload: WeightTargetPayload | null) => void;
  onSaveCreatineConfig: (payload: CreatineConfigPayload) => void;
  onSaveCreatineLog: (payload: CreatineLogPayload) => void;
  onResolvePendingHabit: (payload: PendingHabitUpdatePayload) => void;
  onSyncOffline: () => void;
  onEnableNotifications: () => void;
  onSendTest: () => void;
  onResetProfile: () => void;
};

const tabCopy: Record<HealthTab, { eyebrow: string; title: string; description: string }> = {
  water: {
    eyebrow: "HydraCare · Hidratación diaria",
    title: "Agua",
    description: "Registra agua, consulta tus alertas y mantén constancia sin fricción.",
  },
  meals: {
    eyebrow: "HydraCare · Nutrición asistida",
    title: "Comidas",
    description: "Usa IA externa solo para estimar, revisa y guarda cuando tú lo confirmes.",
  },
  creatine: {
    eyebrow: "HydraCare · Creatina",
    title: "Creatina",
    description: "Configura recordatorio, revisa estado del día y controla retrasos.",
  },
  weight: {
    eyebrow: "HydraCare · Seguimiento",
    title: "Peso",
    description: "Lleva historial y tendencia de forma saludable, sin presión estética.",
  },
  report: {
    eyebrow: "HydraCare · Reporte semanal",
    title: "Reporte",
    description: "Genera un PDF oscuro con agua, comida, peso, creatina, gráficas y rachas.",
  },
};

function formatMl(value: number) {
  return `${Math.round(value).toLocaleString("es-CO")} ml`;
}

function DashboardLoadingSkeleton({ title }: { title: string }) {
  return (
    <div className="dashboard-loading-skeleton" aria-live="polite" aria-label={`Cargando ${title}`}>
      <section className="panel premium-hero skeleton-dashboard-hero">
        <div className="skeleton-copy">
          <div className="skeleton-line eyebrow-line" />
          <div className="skeleton-line title-line" />
          <div className="skeleton-line body-line" />
          <div className="skeleton-line body-line small" />
        </div>
        <div className="skeleton-chip" />
      </section>

      <section className="premium-stats-grid skeleton-dashboard-stats" aria-hidden="true">
        {Array.from({ length: 5 }).map((_, index) => (
          <article className="panel premium-stat skeleton-stat-card" key={index}>
            <div className="skeleton-line tiny-line" />
            <div className="skeleton-line stat-value" />
          </article>
        ))}
      </section>

      <div className="dashboard-grid skeleton-dashboard-grid" aria-hidden="true">
        <section className="panel analytics-hero-card skeleton-panel-large">
          <div className="skeleton-ring" />
          <div className="skeleton-form-grid">
            <div className="skeleton-input" />
            <div className="skeleton-input" />
            <div className="skeleton-input" />
            <div className="skeleton-input" />
          </div>
        </section>

        <section className="panel analytics-chart-card skeleton-panel-chart">
          <div className="section-heading">
            <div className="skeleton-copy">
              <div className="skeleton-line eyebrow-line" />
              <div className="skeleton-line title-line compact-title" />
            </div>
            <div className="skeleton-chip" />
          </div>
          <div className="skeleton-chart-bars">
            {Array.from({ length: 7 }).map((_, index) => (
              <div className="skeleton-chart-bar" key={index} />
            ))}
          </div>
        </section>

        <section className="panel analytics-chart-card skeleton-panel-list">
          <div className="skeleton-line short" />
          <div className="skeleton-list">
            <div className="skeleton-list-row" />
            <div className="skeleton-list-row" />
            <div className="skeleton-list-row" />
          </div>
        </section>
      </div>
    </div>
  );
}

export function DashboardView({
  data,
  busy,
  offlineMode,
  offlineQueueCount = 0,
  waterAnimationKey = 0,
  waterAnimationMessage = null,
  onQuickAdd,
  onUndo,
  onDeleteWaterLog,
  onAddMeal,
  onAddWeight,
  onDeleteMeal,
  onDeleteWeight,
  onDeleteCreatine,
  onSaveWeightTarget,
  onSaveCreatineConfig,
  onSaveCreatineLog,
  onResolvePendingHabit,
  onSyncOffline,
  onEnableNotifications,
  onSendTest,
  onResetProfile,
}: Props) {
  const [activeTab, setActiveTab] = useState<HealthTab>("water");
  const copy = tabCopy[activeTab];
  const pendingCount = data.health.pendingHabits.length;

  const metricCards = useMemo(() => {
    const latestWeight = data.health.weight.latest;

    return [
      { label: "Agua hoy", value: formatMl(data.summary.consumedTodayMl), tone: "tone-blue" },
      { label: "Comidas", value: String(data.health.mealsToday.length), tone: "tone-green" },
      { label: "Pendientes", value: String(pendingCount), tone: "tone-amber" },
      { label: "Racha", value: `${data.health.streak.current}d`, tone: "tone-purple" },
      {
        label: "Peso",
        value: latestWeight ? `${latestWeight.weight} ${latestWeight.unit.toLowerCase()}` : "—",
        tone: "tone-cyan",
      },
    ];
  }, [data, pendingCount]);

  return (
    <section className={`screen-shell dashboard-shell dark-dashboard${busy ? " app-is-busy" : ""}`}>
      {busy ? (
        <DashboardLoadingSkeleton title={copy.title} />
      ) : (
        <>
      <section className="panel premium-hero">
        <div>
          <div className="premium-eyebrow">{copy.eyebrow}</div>
          <h1>{copy.title}</h1>
          <p>{copy.description}</p>
        </div>

        <div className="hero-actions">
          <div className="status-badge">
            {data.summary.status === "GOAL_REACHED" ? "Meta alcanzada" : "Seguimiento activo"}
          </div>
          <button className="ghost-btn compact hero-edit-profile" type="button" onClick={onResetProfile}>
            Editar perfil
          </button>
        </div>
      </section>

      <section className="premium-stats-grid" aria-label="Resumen rápido">
        {metricCards.map((card) => (
          <article className={`panel premium-stat ${card.tone}`} key={card.label}>
            <span>{card.label}</span>
            <strong>{card.value}</strong>
          </article>
        ))}
      </section>

      {offlineMode || offlineQueueCount > 0 ? (
        <div className="offline-strip panel dark-offline-strip">
          <div>
            <strong>Modo offline</strong>
            <span>{offlineQueueCount} cambios pendientes por sincronizar.</span>
          </div>
          <button className="ghost-btn compact" onClick={onSyncOffline}>
            Sincronizar
          </button>
        </div>
      ) : null}

      <div className="tab-panel" key={activeTab}>
        {activeTab === "water" ? (
          <div className="dashboard-grid">
            <section className="panel analytics-hero-card">
              <div className="analytics-ring-wrap">
                <GoalRingChart
                  percentage={data.summary.percentage}
                  consumedMl={data.summary.consumedTodayMl}
                  goalMl={data.summary.goalMl}
                />

                <div className="progress-insight">
                  <div>
                    <span>Meta</span>
                    <strong>{formatMl(data.summary.goalMl)}</strong>
                  </div>
                  <div>
                    <span>Restante</span>
                    <strong>{formatMl(Math.max(0, data.summary.remainingMl))}</strong>
                  </div>
                </div>
              </div>

              <QuickAdd
                defaultGlassMl={data.profile.glassSizeMl}
                disabled={busy}
                onQuickAdd={onQuickAdd}
                onUndo={onUndo}
              />
            </section>

            <HabitCoachCard data={data} disabled={busy} onSelectTab={setActiveTab} />

            <section className="panel analytics-chart-card">
              <div className="section-heading">
                <div>
                  <div className="premium-eyebrow">Gráfica semanal</div>
                  <h2>Consumo de agua</h2>
                </div>
                <div className="status-badge subtle">
                  {data.summary.percentage >= 100 ? "Excelente" : "En progreso"}
                </div>
              </div>
              <WeeklyTrendChart data={data.weekly} />
            </section>

            <section className="panel analytics-chart-card">
              <div className="section-heading">
                <div>
                  <div className="premium-eyebrow">Adherencia</div>
                  <h2>Actividad semanal</h2>
                </div>
                <div className="status-badge subtle">Mejor racha: {data.health.streak.best}d</div>
              </div>
              <HabitActivityChart data={data.health.weeklyActivity} />
            </section>

            <PendingHabitsCard
              timezone={data.profile.timezone}
              pending={data.health.pendingHabits}
              disabled={busy}
              onResolve={onResolvePendingHabit}
            />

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

            <RecordsCard timezone={data.profile.timezone} records={data.todayLogs} disabled={busy} onDeleteRecord={onDeleteWaterLog} />
          </div>
        ) : null}

        {activeTab === "meals" ? (
          <div className="dashboard-grid single-flow">
            <HabitCoachCard data={data} disabled={busy} onSelectTab={setActiveTab} />
            <MealTrackerCard
              timezone={data.profile.timezone}
              mealsToday={data.health.mealsToday}
              recentMeals={data.health.recentMeals}
              disabled={busy}
              onSave={onAddMeal}
              onDeleteMeal={onDeleteMeal}
            />
            <section className="panel analytics-chart-card">
              <div className="section-heading">
                <div>
                  <div className="premium-eyebrow">Nutrición</div>
                  <h2>Actividad semanal</h2>
                </div>
              </div>
              <HabitActivityChart data={data.health.weeklyActivity} />
            </section>
            <StreakCard data={data.health} />
          </div>
        ) : null}

        {activeTab === "creatine" ? (
          <div className="dashboard-grid single-flow">
            <HabitCoachCard data={data} disabled={busy} onSelectTab={setActiveTab} />
            <CreatineCard
              data={data.health.creatine}
              disabled={busy}
              onSaveConfig={onSaveCreatineConfig}
              onSaveLog={onSaveCreatineLog}
              onDeleteLog={onDeleteCreatine}
            />
            <PendingHabitsCard
              timezone={data.profile.timezone}
              pending={data.health.pendingHabits.filter((item) => item.type === "CREATINE")}
              disabled={busy}
              onResolve={onResolvePendingHabit}
            />
            <StreakCard data={data.health} />
          </div>
        ) : null}

        {activeTab === "weight" ? (
          <div className="dashboard-grid single-flow">
            <WeightTrackerCard
              timezone={data.profile.timezone}
              weight={data.health.weight}
              disabled={busy}
              onSave={onAddWeight}
              onDeleteWeight={onDeleteWeight}
              onSaveTarget={onSaveWeightTarget}
            />
            <section className="panel analytics-chart-card">
              <div className="section-heading">
                <div>
                  <div className="premium-eyebrow">Seguimiento</div>
                  <h2>Consistencia semanal</h2>
                </div>
              </div>
              <HabitActivityChart data={data.health.weeklyActivity} />
            </section>
            <StreakCard data={data.health} />
          </div>
        ) : null}

        {activeTab === "report" ? (
          <div className="dashboard-grid single-flow">
            <WeeklyReportCard data={data} />
            <section className="panel analytics-chart-card">
              <div className="section-heading">
                <div>
                  <div className="premium-eyebrow">Resumen visual</div>
                  <h2>Agua semanal</h2>
                </div>
              </div>
              <WeeklyTrendChart data={data.weekly} />
            </section>
            <StreakCard data={data.health} />
          </div>
        ) : null}
      </div>

      <div className="health-note panel">
        <div className="card-title">Nota importante</div>
        <p className="muted">{data.summary.disclaimer}</p>
      </div>

        </>
      )}

      <MantaRayThreeSwim runId={waterAnimationKey} message={waterAnimationMessage} />

      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />
    </section>
  );
}
