export function AppSkeleton({ title = "Cargando" }: { title?: string }) {
  return (
    <section className="skeleton-screen panel" aria-live="polite" aria-label={title}>
      <div className="skeleton-topline">
        <div className="skeleton-avatar" />
        <div className="skeleton-copy">
          <div className="skeleton-line short" />
          <div className="skeleton-line tiny-line" />
        </div>
      </div>

      <div className="skeleton-hero">
        <div className="skeleton-line eyebrow-line" />
        <div className="skeleton-line title-line" />
        <div className="skeleton-line body-line" />
        <div className="skeleton-line body-line small" />
      </div>

      <div className="skeleton-stats">
        {Array.from({ length: 5 }).map((_, index) => (
          <div className="skeleton-stat" key={index}>
            <div className="skeleton-line tiny-line" />
            <div className="skeleton-line stat-value" />
          </div>
        ))}
      </div>

      <div className="skeleton-card">
        <div className="skeleton-line short" />
        <div className="skeleton-form-grid">
          <div className="skeleton-input" />
          <div className="skeleton-input" />
          <div className="skeleton-input wide" />
          <div className="skeleton-button" />
        </div>
      </div>
    </section>
  );
}
