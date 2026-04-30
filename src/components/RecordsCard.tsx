"use client";

import { getTimeLabel } from "@/lib/time";

type Props = {
  timezone: string;
  records: Array<{ id: string; amountMl: number; loggedAt: string }>;
};

export function RecordsCard({ records, timezone }: Props) {
  return (
    <div className="panel records-card">
      <div className="card-title">Registros de hoy</div>
      <div className="records-list">
        {records.length === 0 ? (
          <div className="empty-state">Aún no hay registros. Empieza con un vaso de agua.</div>
        ) : (
          records.map((record) => (
            <div className="record-row" key={record.id}>
              <div className="record-badge">💧</div>
              <div className="record-copy">
                <div>{getTimeLabel(record.loggedAt, timezone)}</div>
                <div className="muted tiny">Agua</div>
              </div>
              <div className="record-amount">{record.amountMl} ml</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
