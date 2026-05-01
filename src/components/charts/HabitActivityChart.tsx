"use client";

type Item = {
  label: string;
  completedHabits: number;
};

type Props = {
  data: Item[];
};

export function HabitActivityChart({ data }: Props) {
  const safeData = data.length ? data : [{ label: "Hoy", completedHabits: 0 }];
  const max = Math.max(...safeData.map((item) => item.completedHabits), 1);

  return (
    <div className="habit-bars">
      {safeData.map((item) => {
        const height = Math.max(12, (item.completedHabits / max) * 100);
        return (
          <div className="habit-bar-col" key={item.label}>
            <div className="habit-bar-track">
              <div className="habit-bar-fill" style={{ height: `${height}%` }} />
            </div>
            <strong>{item.completedHabits}</strong>
            <span>{item.label}</span>
          </div>
        );
      })}
    </div>
  );
}
