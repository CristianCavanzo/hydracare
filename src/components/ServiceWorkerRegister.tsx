"use client";

import { useEffect } from "react";

const MODEL_URL = "/models/manta-ray.v1.glb";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    let cancelled = false;

    async function registerServiceWorker() {
      try {
        const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        await navigator.serviceWorker.ready;

        // Warm the browser cache early. After this, GLTFLoader can load the manta
        // from the device instead of downloading it again on each action.
        if (!cancelled && "caches" in window) {
          const cache = await caches.open("hydracare-shell-v3");
          const cached = await cache.match(MODEL_URL);
          if (!cached) {
            await cache.add(MODEL_URL);
          }
        }

        // Keep the active service worker fresh after deploys.
        registration.update().catch(() => undefined);
      } catch {
        // Do not block the app if the browser blocks service workers.
      }
    }

    registerServiceWorker();

    return () => {
      cancelled = true;
    };
  }, []);

  return null;
}
