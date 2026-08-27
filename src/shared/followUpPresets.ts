export const DEFAULT_FOLLOW_UP_PRESET_DAYS = [3, 7, 14, 30] as const;
export const MAX_FOLLOW_UP_PRESETS = 5;
export const MAX_FOLLOW_UP_PRESET_DAYS = 3650;

export function normalizeFollowUpPresetDays(value: unknown): number[] {
  if (!Array.isArray(value)) return [...DEFAULT_FOLLOW_UP_PRESET_DAYS];
  return [
    ...new Set(
      value.filter(
        (days): days is number =>
          typeof days === 'number' &&
          Number.isInteger(days) &&
          days > 0 &&
          days <= MAX_FOLLOW_UP_PRESET_DAYS,
      ),
    ),
  ]
    .sort((a, b) => a - b)
    .slice(0, MAX_FOLLOW_UP_PRESETS);
}

export function validateFollowUpPresetDays(value: number[]): number[] {
  if (
    !Array.isArray(value) ||
    value.some((days) => !Number.isInteger(days) || days <= 0 || days > MAX_FOLLOW_UP_PRESET_DAYS)
  ) {
    throw new Error(
      `Follow-up intervals must be whole days from 1 to ${MAX_FOLLOW_UP_PRESET_DAYS}.`,
    );
  }
  const normalized = [...new Set(value)].sort((a, b) => a - b);
  if (normalized.length > MAX_FOLLOW_UP_PRESETS) {
    throw new Error(`Choose no more than ${MAX_FOLLOW_UP_PRESETS} follow-up intervals.`);
  }
  return normalized;
}
