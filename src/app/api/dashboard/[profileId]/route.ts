import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, ok } from "@/lib/apiResponse";
import { getAuthenticatedUserId, unauthorizedMessage } from "@/lib/authGuard";
import { buildDashboard } from "@/lib/dashboardData";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ profileId: string }> }
) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return fail(unauthorizedMessage(), 401);

    const { profileId } = await context.params;
    const profile = await prisma.hydrationProfile.findFirst({ where: { id: profileId, userId } });
    if (!profile) return fail("Perfil no encontrado o no autorizado.", 404);

    return ok(await buildDashboard(profile));
  } catch (error) {
    return fail(error instanceof Error ? error.message : "No se pudo cargar el dashboard.", 400);
  }
}
