import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, ok } from "@/lib/apiResponse";
import { getAuthenticatedUserId, unauthorizedMessage } from "@/lib/authGuard";
import { getLocalDate } from "@/lib/time";
import {
  parseCreatineConfigInput,
  parseCreatineLogInput,
  parseHydrationLogInput,
  parseMealLogInput,
  parsePendingHabitUpdateInput,
  parseWeightLogInput,
} from "@/lib/validation";
import { markDailyActivity, markPendingCompleted } from "@/lib/health/activity";
import { buildDashboard } from "@/lib/dashboardData";

type SyncAction = {
  id?: string;
  type?: string;
  payload?: unknown;
  createdAt?: string;
};

export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return fail(unauthorizedMessage(), 401);

    const profile = await prisma.hydrationProfile.findUnique({ where: { userId } });
    if (!profile) return fail("Primero debes configurar tu perfil.", 404);

    const body = await request.json();
    const actions = Array.isArray(body?.actions) ? (body.actions as SyncAction[]) : [];
    if (actions.length === 0) return ok({ processed: [], failed: [], dashboard: await buildDashboard(profile) });

    const processed: string[] = [];
    const failed: Array<{ id: string | null; reason: string }> = [];

    for (const action of actions.slice(0, 50)) {
      try {
        if (!action.id || !action.type) throw new Error("Acción inválida.");

        if (action.type === "hydration:add") {
          const input = parseHydrationLogInput(action.payload);
          const now = action.createdAt ? new Date(action.createdAt) : new Date();
          const localDate = getLocalDate(now, profile.timezone);
          await prisma.hydrationLog.create({ data: { profileId: profile.id, amountMl: input.amountMl, source: input.source, loggedAt: now, localDate } });
          await Promise.all([markDailyActivity(profile.id, localDate, "hasWater"), markPendingCompleted(profile.id, localDate, "WATER")]);
        }

        if (action.type === "meal:add") {
          const input = parseMealLogInput(action.payload);
          const localDate = getLocalDate(input.loggedAt, profile.timezone);
          await prisma.mealLog.create({
            data: {
              profileId: profile.id,
              mealName: input.mealName,
              mealType: input.mealType,
              description: input.description,
              estimatedCalories: input.estimatedCalories,
              proteinGrams: input.proteinGrams,
              carbsGrams: input.carbsGrams,
              fatGrams: input.fatGrams,
              confidence: input.confidence,
              assumptions: input.assumptions,
              recommendation: input.recommendation,
              userNotes: input.userNotes,
              loggedAt: input.loggedAt,
              localDate,
            },
          });
          await markDailyActivity(profile.id, localDate, "hasMeal");
        }

        if (action.type === "weight:add") {
          const input = parseWeightLogInput(action.payload);
          const localDate = getLocalDate(input.loggedAt, profile.timezone);
          await prisma.weightLog.create({ data: { profileId: profile.id, weight: input.weight, unit: input.unit, weightKg: input.weightKg, note: input.note, loggedAt: input.loggedAt, localDate } });
          await markDailyActivity(profile.id, localDate, "hasWeight");
        }

        if (action.type === "creatine-config:update") {
          const input = parseCreatineConfigInput(action.payload);
          await prisma.creatineConfig.upsert({ where: { profileId: profile.id }, create: { profileId: profile.id, ...input }, update: input });
        }

        if (action.type === "creatine-log:add") {
          const input = parseCreatineLogInput(action.payload);
          const localDate = getLocalDate(input.loggedAt, profile.timezone);
          await prisma.creatineLog.create({ data: { profileId: profile.id, status: input.status, doseText: input.doseText, note: input.note, loggedAt: input.loggedAt, localDate } });
          if (input.status === "TAKEN" || input.status === "DELAYED") {
            await Promise.all([markDailyActivity(profile.id, localDate, "hasCreatine"), markPendingCompleted(profile.id, localDate, "CREATINE")]);
          }
        }

        if (action.type === "pending:update") {
          const input = parsePendingHabitUpdateInput(action.payload);
          const pending = await prisma.pendingHabit.findFirst({ where: { id: input.id, profileId: profile.id } });
          if (!pending) throw new Error("Pendiente no encontrado.");
          await prisma.pendingHabit.update({ where: { id: pending.id }, data: { status: input.status, note: input.note, completedAt: input.status === "COMPLETED_LATE" ? new Date() : null } });
        }

        processed.push(action.id);
      } catch (error) {
        failed.push({ id: action.id ?? null, reason: error instanceof Error ? error.message : "Error desconocido" });
      }
    }

    const freshProfile = await prisma.hydrationProfile.findUniqueOrThrow({ where: { id: profile.id } });
    return ok({ processed, failed, dashboard: await buildDashboard(freshProfile) });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "No se pudo sincronizar la cola offline.", 400);
  }
}
