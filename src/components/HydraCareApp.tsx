"use client";

import { signIn, signOut, useSession } from "next-auth/react";
import { AuthCard } from "./AuthCard";
import { DashboardView } from "./DashboardView";
import { OnboardingCard } from "./OnboardingCard";
import { useHydraCare } from "@/hooks/useHydraCare";

export function HydraCareApp() {
  const { data: session, status } = useSession();
  const authLoading = status === "loading";
  const authenticated = status === "authenticated";
  const {
    dashboard,
    loading,
    submitting,
    error,
    success,
    onboard,
    quickAdd,
    undoLast,
    enableNotifications,
    testNotification,
    resetProfile,
  } = useHydraCare(authenticated);

  return (
    <main className="app-gradient">
      <div className="app-frame">
        {authLoading ? (
          <div className="loading-shell panel">Validando sesión...</div>
        ) : !authenticated ? (
          <AuthCard onLogin={() => signIn("google", { callbackUrl: "/" })} />
        ) : (
          <>
            <div className="session-strip panel">
              <div className="session-user">
                {session?.user?.image ? <img src={session.user.image} alt="Avatar" /> : <div className="session-avatar">HC</div>}
                <div>
                  <strong>{session?.user?.name ?? "Cuenta Google"}</strong>
                  <span>{session?.user?.email ?? "Sesión activa"}</span>
                </div>
              </div>
              <button type="button" className="ghost-btn compact" onClick={() => signOut({ callbackUrl: "/" })}>
                Salir
              </button>
            </div>

            {error ? <div className="flash flash-error panel">{error}</div> : null}
            {success ? <div className="flash flash-success panel">{success}</div> : null}

            {loading ? (
              <div className="loading-shell panel">Cargando HydraCare...</div>
            ) : dashboard ? (
              <DashboardView
                data={dashboard}
                busy={submitting}
                onQuickAdd={quickAdd}
                onUndo={undoLast}
                onEnableNotifications={enableNotifications}
                onSendTest={testNotification}
                onResetProfile={resetProfile}
              />
            ) : (
              <OnboardingCard loading={submitting} onSubmit={onboard} />
            )}
          </>
        )}
      </div>
    </main>
  );
}
