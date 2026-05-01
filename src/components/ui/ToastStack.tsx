"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  error?: string | null;
  success?: string | null;
};

type ToastItem = {
  id: string;
  type: "success" | "error";
  title: string;
  message: string;
  exiting: boolean;
};

export function ToastStack({ error, success }: Props) {
  const [toast, setToast] = useState<ToastItem | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const removeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const clearTimers = () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      if (removeTimerRef.current) window.clearTimeout(removeTimerRef.current);
      hideTimerRef.current = null;
      removeTimerRef.current = null;
    };

    const message = error ?? success;
    if (!message) {
      clearTimers();
      setToast(null);
      return;
    }

    const type: ToastItem["type"] = error ? "error" : "success";
    const duration = type === "error" ? 5200 : 3000;

    clearTimers();

    setToast({
      id: `${type}-${Date.now()}-${message.slice(0, 12)}`,
      type,
      title: type === "success" ? "Listo" : "Revisa esto",
      message,
      exiting: false,
    });

    hideTimerRef.current = window.setTimeout(() => {
      setToast((current) => (current ? { ...current, exiting: true } : null));
    }, duration);

    removeTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, duration + 240);

    return clearTimers;
  }, [error, success]);

  if (!toast) return null;

  return (
    <div className="toast-stack" aria-live="polite">
      <div className={`toast-card toast-${toast.type}${toast.exiting ? " toast-exit" : ""}`} key={toast.id}>
        <div className="toast-icon">{toast.type === "success" ? "✓" : "!"}</div>
        <div>
          <strong>{toast.title}</strong>
          <span>{toast.message}</span>
        </div>
        <button
          type="button"
          className="toast-close"
          onClick={() => setToast(null)}
          aria-label="Cerrar notificación"
        >
          ×
        </button>
      </div>
    </div>
  );
}
