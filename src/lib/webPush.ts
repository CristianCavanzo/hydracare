import webpush from "web-push";

let configured = false;

export function configureWebPush() {
  if (configured) return;
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) {
    throw new Error("Missing VAPID configuration.");
  }
  webpush.setVapidDetails(subject, publicKey, privateKey);
  configured = true;
}

export async function sendPush(
  subscription: {
    endpoint: string;
    keys: { p256dh: string; auth: string };
  },
  payload: { title: string; body: string; url?: string; tag?: string }
) {
  configureWebPush();
  return webpush.sendNotification(
    subscription,
    JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url ?? process.env.NEXT_PUBLIC_APP_URL ?? "/",
      tag: payload.tag ?? "hydracare-reminder",
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png"
    }),
    { TTL: 1800, urgency: "normal" }
  );
}
