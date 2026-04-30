import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { fail, ok } from "@/lib/apiResponse";
import { parseSubscription } from "@/lib/validation";
import { getAuthenticatedUserId, unauthorizedMessage } from "@/lib/authGuard";

function getDeviceLabel(userAgent: string | null) {
  if (!userAgent) return "Dispositivo vinculado";
  const ua = userAgent.toLowerCase();
  const device = ua.includes("mobile") || ua.includes("android") || ua.includes("iphone") ? "Celular" : "PC";
  const browser = ua.includes("edg/") ? "Edge" : ua.includes("chrome") ? "Chrome" : ua.includes("safari") ? "Safari" : ua.includes("firefox") ? "Firefox" : "Navegador";
  return `${device} · ${browser}`;
}

export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return fail(unauthorizedMessage(), 401);

    const body = parseSubscription(await request.json());
    const profile = await prisma.hydrationProfile.findUnique({ where: { userId } });
    if (!profile) return fail("Primero debes configurar tu perfil de hidratación.", 404);

    const userAgent = request.headers.get("user-agent");
    const saved = await prisma.pushSubscription.upsert({
      where: { endpoint: body.subscription.endpoint },
      create: {
        profileId: profile.id,
        endpoint: body.subscription.endpoint,
        p256dh: body.subscription.keys.p256dh,
        auth: body.subscription.keys.auth,
        active: true,
        userAgent,
        deviceLabel: getDeviceLabel(userAgent),
        lastUsedAt: new Date(),
      },
      update: {
        profileId: profile.id,
        p256dh: body.subscription.keys.p256dh,
        auth: body.subscription.keys.auth,
        active: true,
        userAgent,
        deviceLabel: getDeviceLabel(userAgent),
        lastUsedAt: new Date(),
        failedAt: null,
        failReason: null,
      },
    });

    const activeDevices = await prisma.pushSubscription.count({ where: { profileId: profile.id, active: true } });
    return ok({ subscription: saved, activeDevices }, 201);
  } catch (error) {
    return fail(error instanceof Error ? error.message : "No se pudo guardar la suscripción.", 400);
  }
}
