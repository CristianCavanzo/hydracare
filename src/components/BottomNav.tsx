"use client";

export type HealthTab = "water" | "meals" | "creatine" | "weight" | "report";

type Props = {
  activeTab: HealthTab;
  onTabChange: (tab: HealthTab) => void;
};

const IconDroplet = () => (
  <svg viewBox="0 0 24 24" fill="none">
    <path d="M12 3.5C9.7 6.8 6 10.4 6 14.2A6 6 0 0 0 18 14.2C18 10.4 14.3 6.8 12 3.5Z" stroke="currentColor" strokeWidth="1.8" />
  </svg>
);

const IconMeal = () => (
  <svg viewBox="0 0 24 24" fill="none">
    <path d="M7 3V11M10 3V11M7 7H10M16 3V12C16 13.1 16.9 14 18 14V21" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

const IconCapsule = () => (
  <svg viewBox="0 0 24 24" fill="none">
    <path d="M8.5 8.5L15.5 15.5M9.2 18.8L5.2 14.8C3.6 13.2 3.6 10.6 5.2 9L9 5.2C10.6 3.6 13.2 3.6 14.8 5.2L18.8 9.2C20.4 10.8 20.4 13.4 18.8 15L15 18.8C13.4 20.4 10.8 20.4 9.2 18.8Z" stroke="currentColor" strokeWidth="1.8" />
  </svg>
);

const IconScale = () => (
  <svg viewBox="0 0 24 24" fill="none">
    <path d="M5 8C5 5.8 6.8 4 9 4H15C17.2 4 19 5.8 19 8V18C19 19.1 18.1 20 17 20H7C5.9 20 5 19.1 5 18V8Z" stroke="currentColor" strokeWidth="1.8" />
    <path d="M12 9L14.5 11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    <circle cx="12" cy="9" r="1.3" fill="currentColor" />
  </svg>
);

const IconChart = () => (
  <svg viewBox="0 0 24 24" fill="none">
    <path d="M5 20V12M12 20V7M19 20V4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

const items = [
  { id: "water" as const, label: "Agua", icon: <IconDroplet /> },
  { id: "meals" as const, label: "Comidas", icon: <IconMeal /> },
  { id: "creatine" as const, label: "Creatina", icon: <IconCapsule /> },
  { id: "weight" as const, label: "Peso", icon: <IconScale /> },
  { id: "report" as const, label: "Reporte", icon: <IconChart /> },
];

export function BottomNav({ activeTab, onTabChange }: Props) {
  return (
    <nav className="bottom-nav premium-bottom-nav panel" aria-label="Navegación principal">
      {items.map((item) => {
        const active = activeTab === item.id;

        return (
          <button
            key={item.id}
            type="button"
            className={active ? "nav-item active" : "nav-item"}
            onClick={() => onTabChange(item.id)}
            aria-current={active ? "page" : undefined}
          >
            <span className="nav-icon" aria-hidden="true">{item.icon}</span>
            <small>{item.label}</small>
          </button>
        );
      })}
    </nav>
  );
}
