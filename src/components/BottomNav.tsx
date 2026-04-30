"use client";

export function BottomNav() {
  return (
    <nav className="bottom-nav panel">
      <button type="button" className="nav-item active"><span>🏠</span><small>Inicio</small></button>
      <button type="button" className="nav-item"><span>⏰</span><small>Alertas</small></button>
      <button type="button" className="nav-item nav-floating"><span>💧</span></button>
      <button type="button" className="nav-item"><span>📊</span><small>Datos</small></button>
      <button type="button" className="nav-item"><span>⚙️</span><small>Ajustes</small></button>
    </nav>
  );
}
