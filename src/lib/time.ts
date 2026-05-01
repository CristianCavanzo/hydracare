export function isValidHHmm(value: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function timeToMinutes(value: string) {
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToHHmm(value: number) {
  const safe = ((value % 1440) + 1440) % 1440;
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function getZonedParts(date: Date, timezone: string) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  const year = get("year");
  const month = get("month");
  const day = get("day");
  const hour = Number(get("hour"));
  const minute = Number(get("minute"));
  return {
    year,
    month,
    day,
    hour,
    minute,
    localDate: `${year}-${month}-${day}`,
    minuteOfDay: hour * 60 + minute,
  };
}

export function getLocalDate(date: Date, timezone: string) {
  return getZonedParts(date, timezone).localDate;
}

export function getTimeLabel(dateIso: string, timezone: string) {
  return new Intl.DateTimeFormat("es-CO", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(dateIso));
}

export function isNowInsideWindow(now: Date, timezone: string, start: string, end: string) {
  const current = getZonedParts(now, timezone).minuteOfDay;
  const startMin = timeToMinutes(start);
  const endMin = timeToMinutes(end);
  return current >= startMin && current <= endMin;
}

export function getNextReminderLabel(now: Date, timezone: string, start: string, end: string, interval: number, lastReminderSentAt?: Date | null) {
  const current = getZonedParts(now, timezone).minuteOfDay;
  const startMin = timeToMinutes(start);
  const endMin = timeToMinutes(end);

  if (current < startMin) return start;
  if (current > endMin) return "Mañana";
  if (!lastReminderSentAt) return minutesToHHmm(Math.min(current + interval, endMin));

  const last = getZonedParts(lastReminderSentAt, timezone).minuteOfDay;
  const next = last + interval;
  return next > endMin ? "Mañana" : minutesToHHmm(next);
}
