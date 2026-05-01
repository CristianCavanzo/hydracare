import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, ok } from "@/lib/apiResponse";
import { getAuthenticatedUserId, unauthorizedMessage } from "@/lib/authGuard";
import { parseCreatineConfigInput } from "@/lib/validation";

export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return fail(unauthorizedMessage(), 401);

    const profile = await prisma.hydrationProfile.findUnique({ where: { userId } });
    if (!profile) return fail("Primero debes configurar tu perfil.", 404);

    const input = parseCreatineConfigInput(await request.json());
    const config = await prisma.creatineConfig.upsert({
      where: { profileId: profile.id },
      create: { profileId: profile.id, ...input },
      update: input,
    });

    return ok({ config });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "No se pudo guardar la configuración de creatina.", 400);
  }
}
