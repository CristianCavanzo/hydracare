"use client";

import { signIn, signOut, useSession } from "next-auth/react";
import { AuthCard } from "./AuthCard";
import { DashboardView } from "./DashboardView";
import { OnboardingCard } from "./OnboardingCard";
import { useHydraCare } from "@/hooks/useHydraCare";
import { AppSkeleton } from "./ui/AppSkeleton";
import { ToastStack } from "./ui/ToastStack";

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
    offlineMode,
    offlineQueueCount,
    mantaRayRunId,
    mantaRayMessage,
    onboard,
    quickAdd,
    undoLast,
    deleteWaterLog,
    addMeal,
    addWeight,
    deleteMeal,
    deleteWeight,
    deleteCreatine,
    updateWeightTarget,
    updateCreatineConfig,
    addCreatineLog,
    resolvePendingHabit,
    enableNotifications,
    testNotification,
    resetProfile,
    syncPendingQueue,
  } = useHydraCare(authenticated);

  return (
    <main className="app-gradient">
      <div className="app-frame">
        {authLoading ? (
          <AppSkeleton title="Validando sesión" />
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

            <ToastStack error={error} success={success} />

            {loading ? (
              <AppSkeleton title="Cargando HydraCare" />
            ) : dashboard ? (
              <DashboardView
                data={dashboard}
                busy={submitting}
                offlineMode={offlineMode}
                offlineQueueCount={offlineQueueCount}
                waterAnimationKey={mantaRayRunId}
                waterAnimationMessage={mantaRayMessage}
                onQuickAdd={quickAdd}
                onUndo={undoLast}
                onDeleteWaterLog={deleteWaterLog}
                onAddMeal={addMeal}
                onAddWeight={addWeight}
                onDeleteMeal={deleteMeal}
                onDeleteWeight={deleteWeight}
                onDeleteCreatine={deleteCreatine}
                onSaveWeightTarget={updateWeightTarget}
                onSaveCreatineConfig={updateCreatineConfig}
                onSaveCreatineLog={addCreatineLog}
                onResolvePendingHabit={resolvePendingHabit}
                onSyncOffline={syncPendingQueue}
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
