import { DEFAULT_NAV_STALE_HOURS } from "./constants";

const NY_FORMATTER = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const MARKET_WEEKDAYS = new Set(["Mon", "Tue", "Wed", "Thu", "Fri"]);
const MARKET_OPEN_MINUTES = 9 * 60 + 30; // 09:30 ET
const MARKET_CLOSE_MINUTES = 16 * 60; // 16:00 ET

/**
 * Returns whether regular US equity market hours are currently open
 * in America/New_York (Mon-Fri, 09:30 inclusive to 16:00 exclusive; ignores holidays).
 */
export function isUsMarketOpen(now: Date = new Date()): boolean {
  if (Number.isNaN(now.getTime())) {
    return false;
  }

  const parts = NY_FORMATTER.formatToParts(now);
  const weekday = parts.find((p) => p.type === "weekday")?.value;
  const hourStr = parts.find((p) => p.type === "hour")?.value;
  const minuteStr = parts.find((p) => p.type === "minute")?.value;

  if (!weekday || !MARKET_WEEKDAYS.has(weekday)) {
    return false;
  }

  const hour = Number(hourStr);
  const minute = Number(minuteStr);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) {
    return false;
  }

  const totalMinutes = hour * 60 + minute;
  return totalMinutes >= MARKET_OPEN_MINUTES && totalMinutes < MARKET_CLOSE_MINUTES;
}

/**
 * Returns the age of nav_price_updated_at in hours, or null if missing/unparseable.
 */
export function getNavPriceAgeHours(
  navPriceUpdatedAt: string | null | undefined,
  now: Date = new Date()
): number | null {
  if (typeof navPriceUpdatedAt !== "string" || navPriceUpdatedAt.trim().length === 0) {
    return null;
  }
  const updatedMs = Date.parse(navPriceUpdatedAt);
  const nowMs = now.getTime();
  if (!Number.isFinite(updatedMs) || !Number.isFinite(nowMs)) {
    return null;
  }
  return (nowMs - updatedMs) / (1000 * 60 * 60);
}

/**
 * Returns true if nav_price_updated_at is older than maxAgeHours,
 * false if within maxAgeHours, or "unknown" if missing/invalid.
 */
export function isNavPriceStale(
  navPriceUpdatedAt: string | null | undefined,
  maxAgeHours: number = DEFAULT_NAV_STALE_HOURS,
  now: Date = new Date()
): boolean | "unknown" {
  if (typeof maxAgeHours !== "number" || !Number.isFinite(maxAgeHours) || maxAgeHours < 0) {
    return "unknown";
  }
  const ageHours = getNavPriceAgeHours(navPriceUpdatedAt, now);
  if (ageHours === null) {
    return "unknown";
  }
  return ageHours > maxAgeHours;
}
