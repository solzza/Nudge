import { calendarDaysSince, compareLocalDates, endOfWeek, toLocalDate } from './dates';
import { normalizeText } from './identity';
import type { Contact, ContactFilters, LocalDate, SortDirection, SortKey, ViewId } from './types';

export function isActive(contact: Contact): boolean {
  return !contact.archivedAt && contact.status !== 'won' && contact.status !== 'closed';
}

function normalizeSearchText(value: string): string {
  return normalizeText(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function contactMatchesSearch(contact: Contact, query: string): boolean {
  const needle = normalizeSearchText(query);
  if (!needle) return true;
  return [contact.name, contact.title, contact.company].some(
    (value) => value && normalizeSearchText(value).includes(needle),
  );
}

export function isDue(contact: Contact, today: LocalDate): boolean {
  return Boolean(
    isActive(contact) &&
    contact.nextFollowUpOn &&
    compareLocalDates(contact.nextFollowUpOn, today) <= 0,
  );
}

export function contactMatchesView(
  contact: Contact,
  view: ViewId,
  today: LocalDate,
  statusId?: string,
): boolean {
  switch (view) {
    case 'today':
      return isDue(contact, today);
    case 'status':
      return Boolean(!contact.archivedAt && statusId && contact.status === statusId);
    case 'all':
      return !contact.archivedAt;
    case 'missing':
      return Boolean(isActive(contact) && (contact.tagIds.length === 0 || !contact.nextFollowUpOn));
    case 'archived':
      return Boolean(contact.archivedAt);
  }
}

function matchesFollowUp(contact: Contact, filters: ContactFilters, today: LocalDate): boolean {
  if (filters.followUp.length === 0) return true;
  const weekEnd = endOfWeek(today);
  return filters.followUp.some((filter) => {
    if (filter === 'none') return !contact.nextFollowUpOn;
    if (!contact.nextFollowUpOn) return false;
    if (filter === 'due_today') return contact.nextFollowUpOn === today;
    if (filter === 'overdue') return compareLocalDates(contact.nextFollowUpOn, today) < 0;
    return (
      compareLocalDates(contact.nextFollowUpOn, today) >= 0 &&
      compareLocalDates(contact.nextFollowUpOn, weekEnd) <= 0
    );
  });
}

export function contactMatchesFilters(
  contact: Contact,
  filters: ContactFilters,
  now = new Date(),
): boolean {
  const today = toLocalDate(now);
  if (!matchesFollowUp(contact, filters, today)) return false;
  const activityAge = contact.lastActivityAt ? calendarDaysSince(contact.lastActivityAt, now) : -1;
  if (
    filters.lastContactDays.length > 0 &&
    !filters.lastContactDays.some((days) => activityAge >= days)
  ) {
    return false;
  }
  if (
    filters.lastSenders.length > 0 &&
    (!contact.lastSender || !filters.lastSenders.includes(contact.lastSender))
  ) {
    return false;
  }
  if (filters.statuses.length > 0 && !filters.statuses.includes(contact.status)) return false;
  if (
    filters.tagIds.length > 0 &&
    !filters.tagIds.some((tagId) => contact.tagIds.includes(tagId))
  ) {
    return false;
  }
  if (filters.heats.length > 0 && (!contact.heat || !filters.heats.includes(contact.heat)))
    return false;
  return true;
}

function timestamp(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? undefined : parsed;
}

function latestActivityTimestamp(contact: Contact): number | undefined {
  const timestamps = [
    timestamp(contact.lastActivityAt),
    timestamp(contact.lastInboundAt),
    timestamp(contact.lastOutboundAt),
  ].filter((value): value is number => value !== undefined);
  return timestamps.length > 0 ? Math.max(...timestamps) : undefined;
}

function compareOptionalNumbers(
  a: number | undefined,
  b: number | undefined,
  direction: SortDirection,
): number {
  if (a === undefined) return b === undefined ? 0 : 1;
  if (b === undefined) return -1;
  return direction === 'ascending' ? a - b : b - a;
}

function compareOptionalText(
  a: string | undefined,
  b: string | undefined,
  direction: SortDirection,
): number {
  if (a === undefined) return b === undefined ? 0 : 1;
  if (b === undefined) return -1;
  const result = a.localeCompare(b);
  return direction === 'ascending' ? result : -result;
}

export function defaultSortDirection(sort: SortKey): SortDirection {
  return sort === 'latest_activity' ? 'descending' : 'ascending';
}

export function sortContacts(
  contacts: Contact[],
  sort: SortKey,
  direction: SortDirection = defaultSortDirection(sort),
): Contact[] {
  const heatRank = { hot: 0, warm: 1, cold: 2, ghost: 3 } as const;
  return [...contacts].sort((a, b) => {
    let result = 0;
    switch (sort) {
      case 'follow_up':
      case 'most_overdue':
        result = compareOptionalText(a.nextFollowUpOn, b.nextFollowUpOn, direction);
        break;
      case 'oldest_contact':
        result = compareOptionalNumbers(timestamp(a.createdAt), timestamp(b.createdAt), direction);
        break;
      case 'latest_activity':
        result = compareOptionalNumbers(
          latestActivityTimestamp(a),
          latestActivityTimestamp(b),
          direction,
        );
        break;
      case 'heat':
        result = compareOptionalNumbers(
          a.heat ? heatRank[a.heat] : undefined,
          b.heat ? heatRank[b.heat] : undefined,
          direction,
        );
        break;
      case 'name':
        result =
          direction === 'ascending' ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
        break;
    }
    return result || a.name.localeCompare(b.name);
  });
}

export function selectContacts(
  contacts: Contact[],
  view: ViewId,
  filters: ContactFilters,
  sort: SortKey,
  now = new Date(),
  statusId?: string,
  direction?: SortDirection,
): Contact[] {
  const today = toLocalDate(now);
  return sortContacts(
    contacts.filter(
      (contact) =>
        contactMatchesView(contact, view, today, statusId) &&
        contactMatchesFilters(contact, filters, now),
    ),
    sort,
    direction,
  );
}

export function countToday(contacts: Contact[], now = new Date()): number {
  const today = toLocalDate(now);
  return contacts.filter((contact) => isDue(contact, today)).length;
}
