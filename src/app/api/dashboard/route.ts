import { prisma } from "@/lib/prisma";
import { fail, ok } from "@/lib/apiResponse";
import { getAuthenticatedUserId, unauthorizedMessage } from "@/lib/authGuard";
import { buildDashboard } from "@/lib/dashboardData";

export async function GET() {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return fail(unauthorizedMessage(), 401);

    const profile = await prisma.hydrationProfile.findUnique({ where: { userId } });
    if (!profile) return fail("Perfil no configurado.", 404);

    return ok(await buildDashboard(profile));
  } catch (error) {
    return fail(error instanceof Error ? error.message : "No se pudo cargar el dashboard.", 400);
  }
}
