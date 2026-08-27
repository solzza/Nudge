import { normalizeText } from '../shared/identity';
import { normalizeFollowUpPresetDays } from '../shared/followUpPresets';
import { buildStatusOptions } from '../shared/statuses';
import { isValidTabFilterId, normalizeContactFilters } from '../shared/tabFilters';
import type { Contact, CustomStatus, Heat, StorageState, Tag } from '../shared/types';

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requiredString(record: UnknownRecord, key: string, label: string): string {
  const value = record[key];
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Invalid backup: ${label} is missing ${key}.`);
  }
  return value.trim();
}

function optionalString(record: UnknownRecord, key: string): string | undefined {
  const value = record[key];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? [
        ...new Set(
          value.filter((item): item is string => typeof item === 'string' && Boolean(item)),
        ),
      ]
    : [];
}

function backupState(value: unknown): UnknownRecord {
  if (!isRecord(value)) throw new Error('Invalid backup file.');
  const candidate = value.format === 'nudge-backup' ? value.state : value;
  if (!isRecord(candidate) || candidate.schemaVersion !== 1) {
    throw new Error('This backup version is not supported.');
  }
  if (!isRecord(candidate.contacts) || !isRecord(candidate.tags)) {
    throw new Error('Invalid backup: contacts or tags are missing.');
  }
  return candidate;
}

function sanitizeTag(value: unknown, id: string): Tag {
  if (!isRecord(value)) throw new Error(`Invalid backup: tag ${id} is malformed.`);
  const name = requiredString(value, 'name', `tag ${id}`).replace(/\s+/g, ' ').slice(0, 64);
  return {
    id,
    name,
    normalizedName: normalizeText(name),
    createdAt: optionalString(value, 'createdAt') ?? new Date().toISOString(),
  };
}

function sanitizeCustomStatus(value: unknown, id: string): CustomStatus {
  if (!isRecord(value)) throw new Error(`Invalid backup: status ${id} is malformed.`);
  const name = requiredString(value, 'name', `status ${id}`).replace(/\s+/g, ' ').slice(0, 32);
  return {
    id,
    name,
    normalizedName: normalizeText(name),
    createdAt: optionalString(value, 'createdAt') ?? new Date().toISOString(),
  };
}

function sanitizeContact(value: unknown, id: string, validTagIds: Set<string>): Contact {
  if (!isRecord(value)) throw new Error(`Invalid backup: contact ${id} is malformed.`);
  const heat = optionalString(value, 'heat');
  const lastSender = optionalString(value, 'lastSender');
  const contact: Contact = {
    id,
    linkedinConversationKey: requiredString(value, 'linkedinConversationKey', `contact ${id}`),
    linkedinConversationUrl: requiredString(value, 'linkedinConversationUrl', `contact ${id}`),
    name: requiredString(value, 'name', `contact ${id}`),
    tagIds: stringArray(value.tagIds).filter((tagId) => validTagIds.has(tagId)),
    status: requiredString(value, 'status', `contact ${id}`),
    createdAt: requiredString(value, 'createdAt', `contact ${id}`),
    updatedAt: requiredString(value, 'updatedAt', `contact ${id}`),
  };

  const optionalFields = [
    'linkedinProfileUrl',
    'title',
    'company',
    'profileImageUrl',
    'lastActivityAt',
    'lastInboundAt',
    'lastOutboundAt',
    'nextFollowUpOn',
    'archivedAt',
  ] as const;
  for (const key of optionalFields) {
    const field = optionalString(value, key);
    if (field) Object.assign(contact, { [key]: field });
  }
  if (heat && ['cold', 'warm', 'hot', 'ghost'].includes(heat)) contact.heat = heat as Heat;
  if (lastSender === 'me' || lastSender === 'contact') contact.lastSender = lastSender;
  const note = optionalString(value, 'note')?.slice(0, 280);
  if (note) contact.note = note;
  return contact;
}

export function restoreStateFromBackup(value: unknown): StorageState {
  const source = backupState(value);
  const tags = Object.fromEntries(
    Object.entries(source.tags as UnknownRecord).map(([id, tag]) => [id, sanitizeTag(tag, id)]),
  );
  const customStatusSource = isRecord(source.customStatuses) ? source.customStatuses : {};
  const customStatuses = Object.fromEntries(
    Object.entries(customStatusSource).map(([id, status]) => [
      id,
      sanitizeCustomStatus(status, id),
    ]),
  );
  const validTagIds = new Set(Object.keys(tags));
  const contacts = Object.fromEntries(
    Object.entries(source.contacts as UnknownRecord).map(([id, contact]) => [
      id,
      sanitizeContact(contact, id, validTagIds),
    ]),
  );
  const labelSource = isRecord(source.statusLabelOverrides) ? source.statusLabelOverrides : {};
  const statusLabelOverrides = Object.fromEntries(
    Object.entries(labelSource).flatMap(([id, label]) => {
      if (typeof label !== 'string' || !label.trim()) return [];
      return [[id, label.trim().replace(/\s+/g, ' ').slice(0, 32)]];
    }),
  );
  const tabFilterSource = isRecord(source.tabFilters) ? source.tabFilters : {};
  const validStatusIds = new Set(
    buildStatusOptions(customStatuses, Object.values(contacts)).map((status) => status.id),
  );
  const tabFilters = Object.fromEntries(
    Object.entries(tabFilterSource)
      .filter(([tabId]) => isValidTabFilterId(tabId, validStatusIds))
      .map(([tabId, filters]) => [
        tabId,
        normalizeContactFilters(filters, validTagIds, validStatusIds),
      ]),
  );

  return {
    schemaVersion: 1,
    contacts,
    tags,
    followUpPresets: normalizeFollowUpPresetDays(source.followUpPresets),
    customStatuses,
    statusLabelOverrides,
    statusOrder: stringArray(source.statusOrder),
    hiddenStatusIds: stringArray(source.hiddenStatusIds),
    tabFilters,
  };
}
