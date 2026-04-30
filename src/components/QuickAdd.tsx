"use client";

type Props = {
  defaultGlassMl: number;
  disabled?: boolean;
  onQuickAdd: (amount: number) => void;
  onUndo: () => void;
};

export function QuickAdd({ defaultGlassMl, disabled, onQuickAdd, onUndo }: Props) {
  const amounts = Array.from(new Set([150, 200, defaultGlassMl || 250, 300]));

  return (
    <div className="panel quickadd-card">
      <div className="card-header-row">
        <div>
          <div className="card-title">Registrar rápido</div>
          <div className="muted tiny">Añade agua en un toque</div>
        </div>
        <button type="button" className="ghost-link" onClick={onUndo} disabled={disabled}>
          Deshacer último
        </button>
      </div>

      <div className="quickadd-grid">
        {amounts.map((amount, index) => (
          <button type="button" key={`${amount}-${index}`} className="add-pill" onClick={() => onQuickAdd(amount)} disabled={disabled}>
            + {amount} ml
          </button>
        ))}
      </div>
    </div>
  );
}
