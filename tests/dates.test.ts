import {
  addDays,
  calendarDaysSince,
  differenceInCalendarDays,
  endOfWeek,
  followUpTone,
  formatFollowUp,
  toLocalDate,
} from '../src/shared/dates';

describe('local date helpers', () => {
  it('keeps calendar arithmetic stable across the spring DST boundary', () => {
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(differenceInCalendarDays('2026-03-30', '2026-03-29')).toBe(1);
  });

  it('calculates the local end of week', () => {
    expect(endOfWeek('2026-08-14')).toBe('2026-08-16');
    expect(endOfWeek('2026-08-16')).toBe('2026-08-16');
  });

  it('counts whole local calendar days rather than 24-hour periods', () => {
    const now = new Date(2026, 7, 14, 0, 5);
    expect(calendarDaysSince(new Date(2026, 7, 13, 23, 55).toISOString(), now)).toBe(1);
  });

  it('formats due and overdue follow-ups', () => {
    expect(formatFollowUp('2026-08-14', '2026-08-14')).toBe('Follow-up today');
    expect(formatFollowUp('2026-08-12', '2026-08-14')).toBe('Overdue 2 days');
    expect(formatFollowUp(undefined, toLocalDate())).toBe('No follow-up');
  });

  it('assigns muted urgency bands to follow-up dates', () => {
    const today = '2026-08-14';
    expect(followUpTone(undefined, today)).toBe('neutral');
    expect(followUpTone('2026-08-13', today)).toBe('overdue');
    expect(followUpTone(today, today)).toBe('today');
    expect(followUpTone('2026-08-17', today)).toBe('soon');
    expect(followUpTone('2026-08-21', today)).toBe('week');
    expect(followUpTone('2026-08-22', today)).toBe('later');
  });
});
