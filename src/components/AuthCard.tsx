"use client";

type Props = {
  onLogin: () => void;
  loading?: boolean;
};

export function AuthCard({ onLogin, loading }: Props) {
  return (
    <section className="screen-shell auth-shell">
      <div className="hero-surface auth-card">
        <div className="eyebrow">HydraCare</div>
        <h1 className="title-xl">Hidratación sincronizada en todos tus dispositivos.</h1>
        <p className="muted">
          Inicia sesión con Google para guardar tu perfil, conservar la sesión y vincular las notificaciones del celular y del PC a la misma cuenta.
        </p>
        <div className="auth-benefits">
          <div><strong>Sesión persistente</strong><span>No dependes de localStorage.</span></div>
          <div><strong>Cuenta única</strong><span>Tu progreso queda asociado a Google.</span></div>
          <div><strong>Push multidispositivo</strong><span>Actívalo en cada equipo y se enviará a todos.</span></div>
        </div>
        <button className="primary-btn" type="button" onClick={onLogin} disabled={loading}>
          {loading ? "Conectando..." : "Continuar con Google"}
        </button>
      </div>
    </section>
  );
}
