import type { LocalDate } from './types';

const DAY_MS = 86_400_000;

export type FollowUpTone = 'neutral' | 'overdue' | 'today' | 'soon' | 'week' | 'later';

export function toLocalDate(date = new Date()): LocalDate {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}` as LocalDate;
}

export function parseLocalDate(value: LocalDate): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year ?? 0, (month ?? 1) - 1, day ?? 1);
}

export function addDays(date: LocalDate, amount: number): LocalDate {
  const parsed = parseLocalDate(date);
  parsed.setDate(parsed.getDate() + amount);
  return toLocalDate(parsed);
}

export function compareLocalDates(a: LocalDate, b: LocalDate): number {
  return a.localeCompare(b);
}

export function endOfWeek(date: LocalDate): LocalDate {
  const parsed = parseLocalDate(date);
  const daysUntilSunday = (7 - parsed.getDay()) % 7;
  return addDays(date, daysUntilSunday);
}

export function calendarDaysSince(isoTimestamp: string, now = new Date()): number {
  const then = new Date(isoTimestamp);
  if (Number.isNaN(then.getTime())) return 0;
  const thenUtcDay = Date.UTC(then.getFullYear(), then.getMonth(), then.getDate());
  const nowUtcDay = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.floor((nowUtcDay - thenUtcDay) / DAY_MS));
}

export function formatFollowUp(date: LocalDate | undefined, today = toLocalDate()): string {
  if (!date) return 'No follow-up';
  const difference = differenceInCalendarDays(date, today);
  if (difference === 0) return 'Follow-up today';
  if (difference === 1) return 'Follow-up tomorrow';
  if (difference < 0) return `Overdue ${Math.abs(difference)} day${difference === -1 ? '' : 's'}`;
  return `Follow-up in ${difference} days`;
}

export function followUpTone(date: LocalDate | undefined, today = toLocalDate()): FollowUpTone {
  if (!date) return 'neutral';
  const difference = differenceInCalendarDays(date, today);
  if (difference < 0) return 'overdue';
  if (difference === 0) return 'today';
  if (difference <= 3) return 'soon';
  if (difference <= 7) return 'week';
  return 'later';
}

export function differenceInCalendarDays(a: LocalDate, b: LocalDate): number {
  const aDate = parseLocalDate(a);
  const bDate = parseLocalDate(b);
  const aUtc = Date.UTC(aDate.getFullYear(), aDate.getMonth(), aDate.getDate());
  const bUtc = Date.UTC(bDate.getFullYear(), bDate.getMonth(), bDate.getDate());
  return Math.round((aUtc - bUtc) / DAY_MS);
}

export function nextLocalMidnight(now = new Date()): number {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 5, 0);
  return midnight.getTime();
}
