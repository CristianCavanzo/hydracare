import type { MealEstimateJson } from "@/types/hydration";

export function buildMealAiPrompt(description: string) {
  const mealDescription = description.trim() || "[DESCRIBIR AQUÍ LA COMIDA O ADJUNTAR IMAGEN]";
  return `Actuarás como un analizador nutricional práctico de comidas a partir de texto o imagen.

Tu tarea es estimar de forma aproximada la información nutricional de una comida descrita o adjunta por el usuario. No debes dar diagnóstico médico, no debes hacer recomendaciones clínicas y no debes fingir precisión exacta. Trabaja con rangos mentales razonables, pero entrega un único valor aproximado por campo.

Analiza la comida usando estas reglas:

Si hay imagen, identifica los alimentos visibles, el método de preparación probable y una porción razonable.
Si hay descripción, usa únicamente la información entregada y estima lo que falte con supuestos razonables.
Si la imagen o descripción es ambigua, incompleta o no permite estimar bien las porciones, usa confidence: "low".
Si la comida es parcialmente clara, usa confidence: "medium".
Si la comida, ingredientes y porciones son bastante claros, usa confidence: "high".
Redondea los valores para evitar falsa precisión:
Calorías: redondea al múltiplo de 10 más cercano.
Proteína, carbohidratos y grasas: redondea al número entero más cercano.
No uses frases médicas como diagnóstico, tratamiento, enfermedad, prescripción o indicación clínica.
No critiques el cuerpo del usuario ni sugieras dietas restrictivas.
La recomendación debe ser breve, práctica y neutral, enfocada en balance general de la comida.
Devuelve exclusivamente JSON válido. No uses markdown, no agregues explicación antes ni después.

Comida o contexto del usuario:
${mealDescription}

Formato exacto de salida:

{
"mealName": "string",
"description": "string",
"estimatedCalories": 0,
"proteinGrams": 0,
"carbsGrams": 0,
"fatGrams": 0,
"confidence": "low | medium | high",
"assumptions": ["string"],
"recommendation": "string"
}

Criterios para llenar cada campo:

mealName: nombre corto y natural de la comida.
description: resumen claro de los alimentos detectados o descritos.
estimatedCalories: calorías aproximadas totales de la comida.
proteinGrams: proteína aproximada total.
carbsGrams: carbohidratos aproximados totales.
fatGrams: grasa aproximada total.
confidence: nivel de confianza según claridad de la imagen/descripción y porciones.
assumptions: lista de supuestos usados, por ejemplo tamaño de porción, método de cocción o ingredientes no visibles.
recommendation: una sugerencia breve para mejorar o equilibrar la comida sin sonar médico ni restrictivo.

Ejemplo de estilo esperado:
El usuario prefiere respuestas directas, estructuradas, sin relleno y con formato exacto. Prioriza utilidad práctica, estimaciones razonables y cero texto innecesario.

Simulación de respuesta esperada:

{
"mealName": "Arroz con pollo y ensalada",
"description": "Plato compuesto por arroz blanco, una porción de pollo cocido y ensalada simple con vegetales.",
"estimatedCalories": 620,
"proteinGrams": 38,
"carbsGrams": 72,
"fatGrams": 18,
"confidence": "medium",
"assumptions": [
"Se estimó una porción de arroz de aproximadamente 1.5 tazas cocidas.",
"Se asumió una porción de pollo de aproximadamente 150 gramos.",
"No se pudo confirmar la cantidad exacta de aceite o aderezos."
],
"recommendation": "La comida parece balanceada; si buscas hacerla más completa, podrías añadir más vegetales o una fuente ligera de fibra."
}`;
}


function numberField(value: unknown, field: string, min = 0, max = 10000) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < min || value > max) {
    throw new Error(`${field} debe ser un número válido.`);
  }
  return value;
}

function stringField(value: unknown, field: string, max = 1200) {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${field} debe ser texto.`);
  return value.trim().slice(0, max);
}

export function parseMealEstimateJson(raw: string): MealEstimateJson {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("El texto pegado no es JSON válido.");
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("El JSON debe ser un objeto.");
  const data = parsed as Record<string, unknown>;
  const confidence = stringField(data.confidence, "confidence", 20).toLowerCase();
  if (!["low", "medium", "high"].includes(confidence)) throw new Error('confidence debe ser "low", "medium" o "high".');

  if (!Array.isArray(data.assumptions)) throw new Error("assumptions debe ser un arreglo de textos.");

  return {
    mealName: stringField(data.mealName, "mealName", 120),
    description: stringField(data.description, "description", 1200),
    estimatedCalories: Math.round(numberField(data.estimatedCalories, "estimatedCalories", 0, 6000) / 10) * 10,
    proteinGrams: Math.round(numberField(data.proteinGrams, "proteinGrams", 0, 400)),
    carbsGrams: Math.round(numberField(data.carbsGrams, "carbsGrams", 0, 800)),
    fatGrams: Math.round(numberField(data.fatGrams, "fatGrams", 0, 400)),
    confidence: confidence as MealEstimateJson["confidence"],
    assumptions: data.assumptions.filter((item): item is string => typeof item === "string" && Boolean(item.trim())).slice(0, 8),
    recommendation: stringField(data.recommendation, "recommendation", 500),
  };
}
