import { prisma } from "@/lib/prisma";
import { fail, ok } from "@/lib/apiResponse";
import { sendPush } from "@/lib/webPush";
import { getAuthenticatedUserId, unauthorizedMessage } from "@/lib/authGuard";

export async function POST() {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) return fail(unauthorizedMessage(), 401);

    const profile = await prisma.hydrationProfile.findUnique({
      where: { userId },
      include: { pushSubscriptions: { where: { active: true } } },
    });
    if (!profile) return fail("Perfil no encontrado.", 404);
    if (profile.pushSubscriptions.length === 0) return fail("No hay dispositivos con notificaciones activas.", 400);

    const now = new Date();
    const results = await Promise.allSettled(
      profile.pushSubscriptions.map((subscription) =>
        sendPush(
          { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
          {
            title: "HydraCare activo",
            body: "Tus recordatorios están vinculados a tu cuenta. Este dispositivo recibirá avisos cuando corresponda.",
            url: process.env.NEXT_PUBLIC_APP_URL ?? "/",
            tag: "hydracare-test",
          }
        )
      )
    );

    await Promise.all(
      results.map((result, index) => {
        const sub = profile.pushSubscriptions[index];
        if (result.status === "fulfilled") {
          return prisma.pushSubscription.update({ where: { id: sub.id }, data: { lastUsedAt: now, failedAt: null, failReason: null } });
        }
        const message = result.reason instanceof Error ? result.reason.message : "Error desconocido";
        return prisma.pushSubscription.update({
          where: { id: sub.id },
          data: {
            failedAt: now,
            failReason: message,
            active: message.includes("404") || message.includes("410") ? false : sub.active,
          },
        });
      })
    );

    return ok({
      sent: results.filter((r) => r.status === "fulfilled").length,
      failed: results.filter((r) => r.status === "rejected").length,
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : "No se pudo enviar la notificación de prueba.", 400);
  }
}
