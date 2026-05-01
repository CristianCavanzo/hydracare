"use client";

import type { DashboardResponse } from "@/types/hydration";

type Props = { data: DashboardResponse };

const reportPrompt = `Actúa como un asistente de salud y hábitos. Analiza este reporte semanal de agua, comida, peso, creatina y adherencia. Dame observaciones útiles, patrones detectados y recomendaciones generales. No des diagnóstico médico. No uses tono alarmista. Prioriza hábitos sostenibles, hidratación, consistencia, proteína suficiente, sueño y actividad física moderada. Si faltan datos, dilo claramente.`;

function escapeHtml(value: string | number | null | undefined) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatMl(value: number) {
  return `${Math.round(value).toLocaleString("es-CO")} ml`;
}

function formatDate(value: string | Date, timezone: string, options?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: timezone,
    day: "2-digit",
    month: "short",
    ...options,
  }).format(new Date(value));
}

function formatTime(value: string | Date, timezone: string) {
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function summaryRow(label: string, value: string | number) {
  return `<div class="summary-row"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`;
}

function dayRow(day: DashboardResponse["health"]["weeklyActivity"][number]) {
  const habits = [
    day.waterMl > 0 ? "Agua" : null,
    day.mealsCount > 0 ? "Comida" : null,
    day.hasWeight ? "Peso" : null,
    day.creatineStatus === "TAKEN" ? "Creatina" : null,
  ].filter(Boolean).join(" · ") || "Sin registros";

  return `<tr>
    <td><strong>${escapeHtml(day.label)}</strong><span>${escapeHtml(day.date)}</span></td>
    <td>${escapeHtml(day.completedHabits)}</td>
    <td>${escapeHtml(formatMl(day.waterMl))}</td>
    <td>${escapeHtml(day.mealsCount)}</td>
    <td>${escapeHtml(day.creatineStatus ? day.creatineStatus.toLowerCase() : "—")}</td>
    <td>${escapeHtml(habits)}</td>
  </tr>`;
}

function buildReportHtml(data: DashboardResponse) {
  const timezone = data.profile.timezone;
  const report = data.health.weeklyReport;
  const weeklyMax = Math.max(...data.weekly.map((day) => day.totalMl), data.summary.goalMl, 1);
  const latestWeight = data.health.weight.latest;
  const todayLogs = [...data.todayLogs].sort((a, b) => new Date(a.loggedAt).getTime() - new Date(b.loggedAt).getTime());
  const mealsToday = data.health.mealsToday;
  const printedAt = formatDate(new Date(), timezone, { year: "numeric" });
  const weekStart = data.health.weeklyActivity[0]?.date ?? data.weekly[0]?.date ?? "";
  const weekEnd = data.health.weeklyActivity.at(-1)?.date ?? data.weekly.at(-1)?.date ?? "";
  const creatineGoalText = data.profile.creatineConfig?.enabled ? data.profile.creatineConfig.doseText || "Configurada" : "No activa";

  const waterBars = data.weekly.map((day) => {
    const height = Math.max(10, Math.round((day.totalMl / weeklyMax) * 120));
    const reached = day.totalMl >= data.summary.goalMl;
    return `<div class="bar-item">
      <div class="bar-track"><div class="bar-fill ${reached ? "is-ok" : ""}" style="height:${height}px"></div></div>
      <span>${escapeHtml(day.label)}</span>
      <small>${escapeHtml(Math.round(day.totalMl))}</small>
    </div>`;
  }).join("");

  const activityDots = data.health.weeklyActivity.map((day) => {
    const active = day.completedHabits > 0;
    return `<div class="activity-dot ${active ? "active" : ""}"><span>${escapeHtml(day.label)}</span><strong>${escapeHtml(day.completedHabits)}</strong></div>`;
  }).join("");

  const waterList = todayLogs.length
    ? todayLogs.map((log) => `<li><span>${escapeHtml(formatTime(log.loggedAt, timezone))}</span><strong>${escapeHtml(formatMl(log.amountMl))}</strong></li>`).join("")
    : `<li><span>Sin registros</span><strong>0 ml</strong></li>`;

  const mealsList = mealsToday.length
    ? mealsToday.map((meal) => `<li><span>${escapeHtml(meal.mealName)} · ${escapeHtml(formatTime(meal.loggedAt, timezone))}</span><strong>${escapeHtml(meal.estimatedCalories)} kcal</strong></li>`).join("")
    : `<li><span>Sin comidas registradas hoy</span><strong>0 kcal</strong></li>`;

  const weightHistory = data.health.weight.history.length
    ? data.health.weight.history.slice(0, 6).map((item) => `<li><span>${escapeHtml(formatDate(item.loggedAt, timezone))}</span><strong>${escapeHtml(item.weight)} ${escapeHtml(item.unit.toLowerCase())}</strong></li>`).join("")
    : `<li><span>Sin historial</span><strong>—</strong></li>`;

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>HydraCare · Reporte semanal</title>
<style>
  :root {
    --bg: #050607;
    --panel: #0d0f12;
    --panel-2: #13161b;
    --card: #171b21;
    --line: #2a3038;
    --text: #f5f7fa;
    --muted: #9ba3af;
    --soft: #d9dde4;
    --accent: #9fe13a;
    --accent-soft: rgba(159, 225, 58, 0.14);
    --warn: #f7b955;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: var(--bg);
    color: var(--text);
    font-family: "Fira Sans", "Montserrat", ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  }
  .page {
    width: 210mm;
    min-height: 297mm;
    margin: 0 auto;
    padding: 16mm;
    background:
      radial-gradient(circle at 14% 8%, rgba(159,225,58,.16), transparent 22%),
      linear-gradient(180deg, #070809 0%, #0b0d10 100%);
  }
  .app-shell {
    border: 1px solid var(--line);
    border-radius: 28px;
    overflow: hidden;
    background: var(--panel);
    box-shadow: 0 28px 80px rgba(0,0,0,.35);
  }
  .topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 20px 22px;
    border-bottom: 1px solid var(--line);
    background: #0a0c10;
  }
  .brand { display: flex; align-items: center; gap: 12px; }
  .logo {
    width: 38px; height: 38px; border-radius: 12px;
    display: grid; place-items: center;
    background: var(--accent); color: #0a0c10; font-weight: 900;
  }
  .brand small, .meta small, .section-label, .muted { color: var(--muted); }
  .brand strong { display: block; font-size: 15px; }
  .meta { text-align: right; line-height: 1.45; }
  .hero {
    margin: 16px;
    border-radius: 24px;
    border: 1px solid rgba(159,225,58,.24);
    background: linear-gradient(145deg, #12161c, #0d1014);
    padding: 18px;
  }
  .hero-grid { display: grid; grid-template-columns: 160px 1fr; gap: 24px; align-items: center; }
  .ring {
    width: 142px; height: 142px; border-radius: 50%;
    background: conic-gradient(var(--accent) ${Math.min(data.summary.percentage, 100)}%, #303741 0);
    display: grid; place-items: center;
  }
  .ring-core {
    width: 104px; height: 104px; border-radius: 50%;
    background: #171b21;
    display: grid; place-items: center;
    text-align: center;
    border: 8px solid #252b33;
  }
  .ring-core strong { font-size: 18px; }
  .hero h1 { font-size: 46px; line-height: .9; margin: 4px 0 6px; letter-spacing: -0.05em; }
  .hero h1 span { font-size: 18px; color: var(--muted); letter-spacing: 0; }
  .section-label { text-transform: uppercase; font-size: 12px; font-weight: 800; letter-spacing: .08em; }
  .goal-chip {
    display: inline-flex; padding: 8px 10px; border-radius: 999px;
    background: var(--accent-soft); color: var(--accent); font-weight: 800; font-size: 12px;
  }
  .grid { display: grid; gap: 14px; padding: 0 16px 16px; }
  .grid.four { grid-template-columns: repeat(4, 1fr); }
  .grid.two { grid-template-columns: 1fr 1fr; }
  .card {
    border-radius: 20px;
    background: var(--card);
    border: 1px solid var(--line);
    padding: 16px;
  }
  .metric .label { color: var(--muted); text-transform: uppercase; font-size: 11px; font-weight: 800; letter-spacing: .08em; }
  .metric strong { display: block; margin-top: 10px; font-size: 26px; letter-spacing: -0.04em; }
  .metric small { color: var(--muted); }
  .bars { height: 190px; display: grid; grid-template-columns: repeat(7, 1fr); gap: 10px; align-items: end; margin-top: 12px; }
  .bar-item { height: 100%; display: grid; grid-template-rows: 1fr auto auto; gap: 6px; text-align: center; color: var(--muted); font-size: 11px; }
  .bar-track { height: 130px; border-radius: 999px; background: #101318; display: flex; align-items: end; justify-content: center; padding: 6px; border: 1px solid #242a32; }
  .bar-fill { width: 18px; border-radius: 999px; background: #444b55; }
  .bar-fill.is-ok { background: linear-gradient(180deg, var(--accent), #72b61f); }
  .activity-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px; margin-top: 12px; }
  .activity-dot { padding: 10px 4px; text-align: center; border-radius: 16px; background: #101318; color: var(--muted); border: 1px solid #242a32; }
  .activity-dot.active { color: var(--accent); background: var(--accent-soft); border-color: rgba(159,225,58,.24); }
  .activity-dot span { display: block; font-size: 11px; }
  .activity-dot strong { display: block; font-size: 18px; margin-top: 2px; }
  .list { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 8px; }
  .list li, .summary-row {
    display: flex; justify-content: space-between; gap: 12px;
    padding: 10px 0; border-bottom: 1px solid var(--line);
  }
  .list li:last-child, .summary-row:last-child { border-bottom: 0; }
  .list span, .summary-row span { color: var(--muted); }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; }
  th, td { text-align: left; padding: 10px 8px; border-bottom: 1px solid var(--line); font-size: 12px; }
  th { color: var(--muted); text-transform: uppercase; letter-spacing: .06em; font-size: 10px; }
  td span { display: block; color: var(--muted); margin-top: 2px; }
  .prompt { white-space: pre-wrap; line-height: 1.45; color: var(--soft); font-size: 12px; }
  .footer { padding: 14px 18px 18px; color: var(--muted); font-size: 11px; display: flex; justify-content: space-between; }
  @page { size: A4; margin: 0; }
  @media print {
    body { background: var(--bg); -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .page { margin: 0; width: 210mm; min-height: 297mm; }
  }
</style>
</head>
<body>
  <main class="page">
    <section class="app-shell">
      <header class="topbar">
        <div class="brand">
          <div class="logo">H</div>
          <div><small>HydraCare</small><strong>Reporte semanal</strong></div>
        </div>
        <div class="meta">
          <strong>${escapeHtml(data.profile.name ?? "Usuario")}</strong><br />
          <small>${escapeHtml(printedAt)} · Semana ${escapeHtml(weekStart)} – ${escapeHtml(weekEnd)}</small>
        </div>
      </header>

      <section class="hero">
        <div class="goal-chip">${data.summary.percentage >= 100 ? "✓ Meta alcanzada" : "Meta en progreso"}</div>
        <div class="hero-grid">
          <div class="ring"><div class="ring-core"><div><strong>${escapeHtml(Math.min(data.summary.percentage, 100))}%</strong><br /><small class="muted">hoy</small></div></div></div>
          <div>
            <div class="section-label">Hidratación diaria</div>
            <h1>${escapeHtml(data.summary.consumedTodayMl.toLocaleString("es-CO"))} <span>ml</span></h1>
            <div class="muted">Meta: <strong>${escapeHtml(formatMl(data.summary.goalMl))}</strong> · Restante: ${escapeHtml(formatMl(data.summary.remainingMl))}</div>
          </div>
        </div>
      </section>

      <section class="grid four">
        <div class="card metric"><div class="label">Racha</div><strong>${escapeHtml(data.health.streak.current)} días</strong><small>${escapeHtml(data.health.streak.message)}</small></div>
        <div class="card metric"><div class="label">Comidas hoy</div><strong>${escapeHtml(mealsToday.length)}</strong><small>${escapeHtml(report.caloriesAverage)} kcal prom.</small></div>
        <div class="card metric"><div class="label">Creatina</div><strong>${escapeHtml(report.creatineTaken)}</strong><small>${escapeHtml(creatineGoalText)}</small></div>
        <div class="card metric"><div class="label">Peso</div><strong>${latestWeight ? `${escapeHtml(latestWeight.weight)} ${escapeHtml(latestWeight.unit.toLowerCase())}` : "—"}</strong><small>${latestWeight ? "Último registro" : "Sin datos"}</small></div>
      </section>

      <section class="grid two">
        <div class="card">
          <div class="section-label">Actividad semanal</div>
          <div class="bars">${waterBars}</div>
        </div>
        <div class="card">
          <div class="section-label">Hábitos completados</div>
          <div class="activity-grid">${activityDots}</div>
          <div style="margin-top:14px">${summaryRow("Mejor racha", `${data.health.streak.best} días`)}${summaryRow("Pendientes actuales", data.health.pendingHabits.length)}</div>
        </div>
      </section>

      <section class="grid two">
        <div class="card"><div class="section-label">Registro de agua — hoy</div><ul class="list">${waterList}</ul></div>
        <div class="card"><div class="section-label">Comidas — hoy</div><ul class="list">${mealsList}</ul></div>
      </section>

      <section class="grid two">
        <div class="card">
          <div class="section-label">Resumen semanal</div>
          ${summaryRow("Alertas agua completadas", report.waterCompletedAlerts)}
          ${summaryRow("Alertas agua retrasadas", report.waterDelayedAlerts)}
          ${summaryRow("Alertas agua omitidas", report.waterSkippedAlerts)}
          ${summaryRow("Proteína promedio", `${report.proteinAverage} g`)}
          ${summaryRow("Carbos promedio", `${report.carbsAverage} g`)}
          ${summaryRow("Grasas promedio", `${report.fatAverage} g`)}
          ${summaryRow("Creatina retrasada", report.creatineDelayed)}
          ${summaryRow("Creatina omitida", report.creatineSkipped)}
        </div>
        <div class="card"><div class="section-label">Historial de peso</div><ul class="list">${weightHistory}</ul></div>
      </section>

      <section class="grid">
        <div class="card">
          <div class="section-label">Detalle por día</div>
          <table>
            <thead><tr><th>Día</th><th>Hábitos</th><th>Agua</th><th>Comidas</th><th>Creatina</th><th>Resumen</th></tr></thead>
            <tbody>${data.health.weeklyActivity.map(dayRow).join("")}</tbody>
          </table>
        </div>
      </section>

      <section class="grid">
        <div class="card"><div class="section-label">Prompt para analizar este PDF con IA externa</div><p class="prompt">${escapeHtml(reportPrompt)}</p></div>
      </section>

      <footer class="footer"><span>HydraCare · Reporte generado automáticamente</span><span>Guardar como PDF desde el navegador</span></footer>
    </section>
  </main>
</body>
</html>`;
}

export function WeeklyReportCard({ data }: Props) {
  const report = data.health.weeklyReport;
  const printReport = () => {
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(buildReportHtml(data));
    w.document.close();
    w.focus();
    window.setTimeout(() => w.print(), 250);
  };

  return (
    <div className="panel health-card weekly-report-card">
      <div className="card-header-row">
        <div>
          <div className="card-title">Reporte semanal PDF</div>
          <div className="muted tiny">Diseño oscuro minimalista, listo para guardar como PDF</div>
        </div>
        <button className="secondary-btn compact" onClick={printReport}>Generar</button>
      </div>
      <div className="report-preview-card">
        <div className="report-preview-top">
          <span>HydraCare</span>
          <strong>{data.profile.name ?? "Usuario"}</strong>
        </div>
        <div className="report-preview-main">
          <div>
            <span>Agua hoy</span>
            <strong>{data.summary.consumedTodayMl.toLocaleString("es-CO")} ml</strong>
            <small>Meta: {data.summary.goalMl.toLocaleString("es-CO")} ml</small>
          </div>
          <div>
            <span>Racha</span>
            <strong>{data.health.streak.current} días</strong>
            <small>Mejor: {data.health.streak.best} días</small>
          </div>
        </div>
      </div>
      <div className="metric-grid">
        <div><span>Calorías prom.</span><strong>{report.caloriesAverage}</strong></div>
        <div><span>Proteína prom.</span><strong>{report.proteinAverage}g</strong></div>
        <div><span>Creatina tomada</span><strong>{report.creatineTaken}</strong></div>
      </div>
    </div>
  );
}
