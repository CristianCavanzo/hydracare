"use client";

import { useMemo, useState } from "react";
import type { DashboardResponse, MealConfidence, MealPayload, MealType } from "@/types/hydration";
import { buildMealAiPrompt, parseMealEstimateJson } from "@/lib/health/mealAi";
import { getTimeLabel } from "@/lib/time";

type Props = {
  timezone: string;
  mealsToday: DashboardResponse["health"]["mealsToday"];
  recentMeals: DashboardResponse["health"]["recentMeals"];
  disabled?: boolean;
  onSave: (payload: MealPayload) => void;
  onDeleteMeal?: (mealId: string) => void;
};

const emptyForm: MealPayload = {
  mealName: "",
  mealType: "OTHER",
  description: "",
  estimatedCalories: 0,
  proteinGrams: 0,
  carbsGrams: 0,
  fatGrams: 0,
  confidence: "MEDIUM",
  assumptions: [],
  recommendation: "",
  userNotes: "",
};

const typeLabels: Record<MealType, string> = {
  BREAKFAST: "Desayuno",
  LUNCH: "Almuerzo",
  DINNER: "Cena",
  SNACK: "Snack",
  OTHER: "Otro",
};

export function MealTrackerCard({ timezone, mealsToday, recentMeals, disabled, onSave, onDeleteMeal }: Props) {
  const [form, setForm] = useState<MealPayload>(emptyForm);
  const [promptSource, setPromptSource] = useState("");
  const [jsonInput, setJsonInput] = useState("");
  const [jsonError, setJsonError] = useState<string | null>(null);
  const prompt = useMemo(() => buildMealAiPrompt(promptSource), [promptSource]);

  const submit = () => {
    if (!form.mealName.trim() || !form.description.trim()) {
      setJsonError("Nombre y descripción son requeridos.");
      return;
    }
    onSave({ ...form, assumptions: form.assumptions.filter(Boolean) });
    setForm(emptyForm);
    setJsonInput("");
    setJsonError(null);
  };

  return (
    <div className="panel health-card">
      <div className="card-header-row">
        <div>
          <div className="card-title">Comidas</div>
          <div className="muted tiny">Registro editable con estimación asistida externa</div>
        </div>
        <div className="soft-chip">Hoy: {mealsToday.length}</div>
      </div>

      <details className="ai-box">
        <summary>Analizar comida con IA externa</summary>
        <label className="field field-full">
          <span>Descripción para generar prompt</span>
          <textarea value={promptSource} onChange={(e) => setPromptSource(e.target.value)} placeholder="Ej: arroz, pollo, aguacate y jugo. La imagen la pegaré en mi IA." />
        </label>
        <label className="field field-full">
          <span>Prompt para IA</span>
          <textarea readOnly value={prompt} />
        </label>
        <button type="button" className="secondary-btn" onClick={() => navigator.clipboard?.writeText(prompt)}>Copiar prompt</button>
        <label className="field field-full">
          <span>Pega el JSON de la IA</span>
          <textarea value={jsonInput} onChange={(e) => setJsonInput(e.target.value)} placeholder='{"mealName":"..."}' />
        </label>
        <button
          type="button"
          className="ghost-btn"
          onClick={() => {
            try {
              const parsed = parseMealEstimateJson(jsonInput);
              setForm((current) => ({
                ...current,
                mealName: parsed.mealName,
                description: parsed.description,
                estimatedCalories: parsed.estimatedCalories,
                proteinGrams: parsed.proteinGrams,
                carbsGrams: parsed.carbsGrams,
                fatGrams: parsed.fatGrams,
                confidence: parsed.confidence.toUpperCase() as MealConfidence,
                assumptions: parsed.assumptions,
                recommendation: parsed.recommendation,
              }));
              setJsonError(null);
            } catch (error) {
              setJsonError(error instanceof Error ? error.message : "JSON inválido.");
            }
          }}
        >Validar y rellenar formulario</button>
        {jsonError ? <div className="inline-error">{jsonError}</div> : null}
      </details>

      <div className="compact-form">
        <label className="field field-full"><span>Nombre</span><input value={form.mealName} onChange={(e) => setForm((s) => ({ ...s, mealName: e.target.value }))} placeholder="Ej: Almuerzo casero" /></label>
        <label className="field"><span>Tipo</span><select value={form.mealType} onChange={(e) => setForm((s) => ({ ...s, mealType: e.target.value as MealType }))}>{Object.entries(typeLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
        <label className="field"><span>Confianza</span><select value={form.confidence} onChange={(e) => setForm((s) => ({ ...s, confidence: e.target.value as MealConfidence }))}><option value="LOW">Baja</option><option value="MEDIUM">Media</option><option value="HIGH">Alta</option></select></label>
        <label className="field field-full"><span>Descripción</span><textarea value={form.description} onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))} /></label>
        <label className="field"><span>Calorías</span><input type="number" value={form.estimatedCalories} onChange={(e) => setForm((s) => ({ ...s, estimatedCalories: Number(e.target.value) }))} /></label>
        <label className="field"><span>Proteína g</span><input type="number" value={form.proteinGrams} onChange={(e) => setForm((s) => ({ ...s, proteinGrams: Number(e.target.value) }))} /></label>
        <label className="field"><span>Carbos g</span><input type="number" value={form.carbsGrams} onChange={(e) => setForm((s) => ({ ...s, carbsGrams: Number(e.target.value) }))} /></label>
        <label className="field"><span>Grasas g</span><input type="number" value={form.fatGrams} onChange={(e) => setForm((s) => ({ ...s, fatGrams: Number(e.target.value) }))} /></label>
        <label className="field field-full"><span>Suposiciones</span><input value={form.assumptions.join("; ")} onChange={(e) => setForm((s) => ({ ...s, assumptions: e.target.value.split(";").map((item) => item.trim()).filter(Boolean) }))} placeholder="Separadas por ;" /></label>
        <label className="field field-full"><span>Recomendación breve</span><textarea value={form.recommendation ?? ""} onChange={(e) => setForm((s) => ({ ...s, recommendation: e.target.value }))} /></label>
        <label className="field field-full"><span>Notas propias</span><textarea value={form.userNotes ?? ""} onChange={(e) => setForm((s) => ({ ...s, userNotes: e.target.value }))} /></label>
        <button type="button" className="primary-btn field-full" disabled={disabled} onClick={submit}>Guardar comida revisada</button>
      </div>

      <div className="health-list">
        {recentMeals.length === 0 ? <div className="empty-state">Aún no hay comidas registradas.</div> : recentMeals.map((meal) => (
          <div className="record-row has-delete" key={meal.id}>
            <div className="record-badge">🍽️</div>
            <div className="record-copy"><div>{meal.mealName}</div><div className="muted tiny">{getTimeLabel(meal.loggedAt, timezone)} · {meal.proteinGrams}g proteína</div></div>
            <div className="record-amount">{meal.estimatedCalories} kcal</div>
            {onDeleteMeal ? (
              <button type="button" className="record-delete" disabled={disabled} onClick={() => onDeleteMeal(meal.id)} aria-label={`Eliminar comida ${meal.mealName}`}>
                Eliminar
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
