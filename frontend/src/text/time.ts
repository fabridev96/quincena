const SECOND = 1_000;
export const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

type UnitName = "day" | "hour" | "minute" | "second";

const UNITS: { name: UnitName; ms: number }[] = [
  { name: "day", ms: DAY },
  { name: "hour", ms: HOUR },
  { name: "minute", ms: MINUTE },
  { name: "second", ms: SECOND },
];

const DATE = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
});

/** "Dec 15, 2026, 9:00 AM", in the time zone of the user. */
export function dateText(time: number): string {
  return DATE.format(time);
}

/** "4 days", "10 minutes"… in the largest unit that fits. */
export function durationText(ms: number): string {
  const unit = UNITS.find((each) => ms >= each.ms) ?? { name: "second", ms: SECOND };
  const count = Math.max(1, Math.floor(ms / unit.ms));
  return `${count} ${unit.name}${count === 1 ? "" : "s"}`;
}

/** How to draw a period: in how many boxes, and what each one is. */
export type PeriodBoxes = { count: number; unit: UnitName | null };

const MIN_BOXES = 2;
const MAX_BOXES = 31;
const DEFAULT_BOXES = 15;

/** One box for each day, hour or minute, or 15 equal boxes if they do not fit. */
export function boxesOf(startTime: number, endTime: number): PeriodBoxes {
  const length = endTime - startTime;
  const unit = UNITS.find(({ ms }) => {
    const count = length / ms;
    return Number.isInteger(count) && count >= MIN_BOXES && count <= MAX_BOXES;
  });
  if (unit === undefined) return { count: DEFAULT_BOXES, unit: null };
  return { count: length / unit.ms, unit: unit.name };
}

/** The value of a `datetime-local` field, in the time zone of the user. */
export function toDateField(time: number): string {
  const offset = new Date(time).getTimezoneOffset() * MINUTE;
  return new Date(time - offset).toISOString().slice(0, "yyyy-mm-ddThh:mm".length);
}

/** The inverse of `toDateField`. It is NaN if the field is empty. */
export function fromDateField(value: string): number {
  return new Date(value).getTime();
}
