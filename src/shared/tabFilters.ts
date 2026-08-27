import type { ContactFilters, FollowUpFilter, Heat, LastSender, ViewId } from './types';
import { EMPTY_FILTERS } from './types';

const FOLLOW_UP_FILTERS = new Set<FollowUpFilter>(['due_today', 'overdue', 'this_week', 'none']);
const LAST_SENDERS = new Set<LastSender>(['me', 'contact']);
const HEATS = new Set<Heat>(['cold', 'warm', 'hot', 'ghost']);

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function uniqueStrings(value: unknown): string[] {
  return Array.isArray(value)
    ? [
        ...new Set(
          value.filter(
            (item): item is string =>
              typeof item === 'string' && Boolean(item.trim()) && item.length <= 160,
          ),
        ),
      ]
    : [];
}

export function cloneContactFilters(filters: ContactFilters = EMPTY_FILTERS): ContactFilters {
  return {
    followUp: [...filters.followUp],
    lastContactDays: [...filters.lastContactDays],
    lastSenders: [...filters.lastSenders],
    statuses: [...filters.statuses],
    tagIds: [...filters.tagIds],
    heats: [...filters.heats],
  };
}

export function normalizeContactFilters(
  value: unknown,
  validTagIds?: Set<string>,
  validStatusIds?: Set<string>,
): ContactFilters {
  if (!isRecord(value)) return cloneContactFilters();
  const followUp = uniqueStrings(value.followUp).filter((item): item is FollowUpFilter =>
    FOLLOW_UP_FILTERS.has(item as FollowUpFilter),
  );
  const lastContactDays = Array.isArray(value.lastContactDays)
    ? [
        ...new Set(
          value.lastContactDays.filter(
            (item): item is number => Number.isInteger(item) && item > 0 && item <= 3650,
          ),
        ),
      ].sort((a, b) => a - b)
    : [];
  const lastSenders = uniqueStrings(value.lastSenders).filter((item): item is LastSender =>
    LAST_SENDERS.has(item as LastSender),
  );
  const statuses = uniqueStrings(value.statuses).filter(
    (statusId) => !validStatusIds || validStatusIds.has(statusId),
  );
  const tagIds = uniqueStrings(value.tagIds).filter(
    (tagId) => !validTagIds || validTagIds.has(tagId),
  );
  const heats = uniqueStrings(value.heats).filter((item): item is Heat => HEATS.has(item as Heat));
  return { followUp, lastContactDays, lastSenders, statuses, tagIds, heats };
}

export function tabFilterId(view: ViewId, statusId?: string): string {
  return view === 'status' ? `status:${statusId ?? ''}` : `view:${view}`;
}

export function defaultTabFilters(view: ViewId, statusId?: string): ContactFilters {
  const filters = cloneContactFilters();
  if (view === 'status' && statusId) filters.statuses = [statusId];
  return filters;
}

export function isSystemTabFilterId(tabId: string): boolean {
  return ['today', 'all', 'missing', 'archived'].some((view) => tabId === `view:${view}`);
}

export function isValidTabFilterId(tabId: string, validStatusIds: Set<string>): boolean {
  return (
    isSystemTabFilterId(tabId) ||
    (tabId.startsWith('status:') && validStatusIds.has(tabId.slice('status:'.length)))
  );
}
