import {
  normalizeLinkedInConversationUrl,
  normalizeLinkedInUrl,
  normalizeText,
} from '../shared/identity';
import { DEFAULT_STATUS_LABELS, HEAT_LABELS } from '../shared/constants';
import {
  DEFAULT_FOLLOW_UP_PRESET_DAYS,
  validateFollowUpPresetDays,
} from '../shared/followUpPresets';
import { cleanContactName, cleanProfessionalText } from '../shared/professional';
import { buildStatusOptions } from '../shared/statuses';
import { isValidTabFilterId, normalizeContactFilters, tabFilterId } from '../shared/tabFilters';
import type {
  Contact,
  ContactFilters,
  ContactPatch,
  CustomStatus,
  DetectedConversation,
  StorageState,
  Tag,
} from '../shared/types';

export function createEmptyState(): StorageState {
  return {
    schemaVersion: 1,
    contacts: {},
    tags: {},
    followUpPresets: [...DEFAULT_FOLLOW_UP_PRESET_DAYS],
    customStatuses: {},
    statusLabelOverrides: {},
    statusOrder: [],
    hiddenStatusIds: [],
    tabFilters: {},
  };
}

export function updateTabFilters(
  state: StorageState,
  tabId: string,
  filters: ContactFilters,
): StorageState {
  const validStatusIds = new Set(
    buildStatusOptions(state.customStatuses, Object.values(state.contacts)).map(
      (status) => status.id,
    ),
  );
  if (!isValidTabFilterId(tabId, validStatusIds)) throw new Error('Tab not found.');
  return {
    ...state,
    tabFilters: {
      ...state.tabFilters,
      [tabId]: normalizeContactFilters(filters, new Set(Object.keys(state.tags)), validStatusIds),
    },
  };
}

export function updateFollowUpPresets(state: StorageState, days: number[]): StorageState {
  return { ...state, followUpPresets: validateFollowUpPresetDays(days) };
}

function validIso(value: string | undefined): string | undefined {
  return value && !Number.isNaN(Date.parse(value)) ? new Date(value).toISOString() : undefined;
}

function newestIso(...values: Array<string | undefined>): string | undefined {
  return values
    .map(validIso)
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1);
}

function hasOwn<T extends object>(value: T, key: keyof T): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function applyContactPatch(contact: Contact, patch: ContactPatch, now: string): Contact {
  const next: Contact = { ...contact, updatedAt: now };
  const optionalKeys = ['nextFollowUpOn', 'archivedAt', 'note'] as const;

  if (patch.status) next.status = patch.status;
  if (patch.tagIds) next.tagIds = [...new Set(patch.tagIds)];
  if (hasOwn(patch, 'heat')) {
    if (!patch.heat) delete next.heat;
    else if (Object.prototype.hasOwnProperty.call(HEAT_LABELS, patch.heat)) next.heat = patch.heat;
  }
  for (const key of optionalKeys) {
    if (!hasOwn(patch, key)) continue;
    const value = patch[key];
    const sanitizedNote =
      key === 'note' && typeof value === 'string' ? value.trim().slice(0, 280) : undefined;
    if (
      value === undefined ||
      value === null ||
      value === '' ||
      (key === 'note' && !sanitizedNote)
    ) {
      delete next[key];
    } else {
      Object.assign(next, { [key]: key === 'note' ? sanitizedNote : value });
    }
  }
  return next;
}

export function findContactByDetection(
  state: StorageState,
  detection: DetectedConversation,
): Contact | undefined {
  const profileUrl = detection.linkedinProfileUrl
    ? normalizeLinkedInUrl(detection.linkedinProfileUrl)
    : undefined;
  return Object.values(state.contacts).find((contact) => {
    if (contact.linkedinConversationKey === detection.linkedinConversationKey) return true;
    return Boolean(
      profileUrl &&
      contact.linkedinProfileUrl &&
      normalizeLinkedInUrl(contact.linkedinProfileUrl) === profileUrl,
    );
  });
}

function mergeDetection(contact: Contact, detection: DetectedConversation, now: string): Contact {
  const detectedActivity = newestIso(
    detection.lastActivityAt,
    detection.lastInboundAt,
    detection.lastOutboundAt,
  );
  const currentActivity = validIso(contact.lastActivityAt);
  const detectionIsNewest = Boolean(
    detectedActivity && (!currentActivity || detectedActivity >= currentActivity),
  );
  const next: Contact = {
    ...contact,
    linkedinConversationKey: detection.linkedinConversationKey,
    linkedinConversationUrl: normalizeLinkedInConversationUrl(detection.linkedinConversationUrl),
    name: cleanContactName(detection.name) ?? cleanContactName(contact.name) ?? contact.name,
    updatedAt: now,
  };

  if (detection.linkedinProfileUrl) {
    next.linkedinProfileUrl = normalizeLinkedInUrl(detection.linkedinProfileUrl);
  }
  const currentTitle = cleanProfessionalText(next.title);
  const currentCompany = cleanProfessionalText(next.company);
  const detectedTitle = cleanProfessionalText(detection.title);
  const detectedCompany = cleanProfessionalText(detection.company);
  if (detectedTitle) next.title = detectedTitle;
  else if (currentTitle) next.title = currentTitle;
  else delete next.title;
  if (detectedCompany) next.company = detectedCompany;
  else if (currentCompany) next.company = currentCompany;
  else delete next.company;
  if (detection.profileImageUrl?.trim()) next.profileImageUrl = detection.profileImageUrl.trim();

  next.lastInboundAt = newestIso(contact.lastInboundAt, detection.lastInboundAt);
  next.lastOutboundAt = newestIso(contact.lastOutboundAt, detection.lastOutboundAt);
  next.lastActivityAt = newestIso(currentActivity, detectedActivity);
  if (detectionIsNewest && detection.lastSender) next.lastSender = detection.lastSender;
  return next;
}

export function upsertFromDetection(
  state: StorageState,
  detection: DetectedConversation,
  persistIfNew: boolean,
  patch: ContactPatch = {},
  now = new Date().toISOString(),
): { state: StorageState; contact: Contact | null } {
  const existing = findContactByDetection(state, detection);
  if (!existing && !persistIfNew) return { state, contact: null };

  const base: Contact = existing
    ? mergeDetection(existing, detection, now)
    : {
        id: crypto.randomUUID(),
        linkedinConversationKey: detection.linkedinConversationKey,
        linkedinConversationUrl: normalizeLinkedInConversationUrl(
          detection.linkedinConversationUrl,
        ),
        name: cleanContactName(detection.name) ?? detection.name.trim(),
        tagIds: [],
        status: 'new',
        createdAt: now,
        updatedAt: now,
      };

  if (!existing) {
    if (detection.linkedinProfileUrl) {
      base.linkedinProfileUrl = normalizeLinkedInUrl(detection.linkedinProfileUrl);
    }
    const title = cleanProfessionalText(detection.title);
    const company = cleanProfessionalText(detection.company);
    if (title) base.title = title;
    if (company) base.company = company;
    if (detection.profileImageUrl?.trim()) base.profileImageUrl = detection.profileImageUrl.trim();
    base.lastInboundAt = validIso(detection.lastInboundAt);
    base.lastOutboundAt = validIso(detection.lastOutboundAt);
    base.lastActivityAt = newestIso(
      detection.lastActivityAt,
      detection.lastInboundAt,
      detection.lastOutboundAt,
    );
    if (detection.lastSender) base.lastSender = detection.lastSender;
  }

  const contact = applyContactPatch(base, patch, now);
  const nextState: StorageState = {
    ...state,
    contacts: { ...state.contacts, [contact.id]: contact },
  };
  return { state: nextState, contact };
}

export function patchContact(
  state: StorageState,
  contactId: string,
  patch: ContactPatch,
  now = new Date().toISOString(),
): { state: StorageState; contact: Contact } {
  const existing = state.contacts[contactId];
  if (!existing) throw new Error('Contact not found.');
  const validTagIds = patch.tagIds?.filter((tagId) => Boolean(state.tags[tagId]));
  const sanitizedPatch = validTagIds ? { ...patch, tagIds: validTagIds } : patch;
  const contact = applyContactPatch(existing, sanitizedPatch, now);
  return {
    state: { ...state, contacts: { ...state.contacts, [contactId]: contact } },
    contact,
  };
}

export function deleteContact(state: StorageState, contactId: string): StorageState {
  if (!state.contacts[contactId]) return state;
  const contacts = { ...state.contacts };
  delete contacts[contactId];
  return { ...state, contacts };
}

export function createTag(
  state: StorageState,
  rawName: string,
  now = new Date().toISOString(),
): { state: StorageState; tag: Tag } {
  const name = rawName.trim().replace(/\s+/g, ' ');
  if (!name) throw new Error('Tag name cannot be empty.');
  const normalizedName = normalizeText(name);
  const existing = Object.values(state.tags).find((tag) => tag.normalizedName === normalizedName);
  if (existing) return { state, tag: existing };
  const tag: Tag = { id: crypto.randomUUID(), name, normalizedName, createdAt: now };
  return { state: { ...state, tags: { ...state.tags, [tag.id]: tag } }, tag };
}

export function createCustomStatus(
  state: StorageState,
  rawName: string,
  now = new Date().toISOString(),
): { state: StorageState; status: CustomStatus } {
  const name = rawName.trim().replace(/\s+/g, ' ');
  if (!name) throw new Error('Status name cannot be empty.');
  const normalizedName = normalizeText(name);
  const defaultStatus = Object.entries(DEFAULT_STATUS_LABELS).find(
    ([, label]) => normalizeText(label) === normalizedName,
  );
  if (defaultStatus) {
    return {
      state,
      status: {
        id: defaultStatus[0],
        name: defaultStatus[1],
        normalizedName,
        createdAt: now,
      },
    };
  }
  const existing = Object.values(state.customStatuses).find(
    (status) => status.normalizedName === normalizedName,
  );
  if (existing) return { state, status: existing };
  const status: CustomStatus = {
    id: `custom:${crypto.randomUUID()}`,
    name,
    normalizedName,
    createdAt: now,
  };
  return {
    state: { ...state, customStatuses: { ...state.customStatuses, [status.id]: status } },
    status,
  };
}

export function deleteCustomStatus(
  state: StorageState,
  statusId: string,
  now = new Date().toISOString(),
): StorageState {
  if (!state.customStatuses[statusId]) return state;
  const customStatuses = { ...state.customStatuses };
  delete customStatuses[statusId];
  const statusLabelOverrides = { ...state.statusLabelOverrides };
  delete statusLabelOverrides[statusId];
  const contacts = Object.fromEntries(
    Object.entries(state.contacts).map(([id, contact]) => [
      id,
      contact.status === statusId ? { ...contact, status: 'new', updatedAt: now } : contact,
    ]),
  );
  const tabFilters = Object.fromEntries(
    Object.entries(state.tabFilters)
      .filter(([tabId]) => tabId !== tabFilterId('status', statusId))
      .map(([tabId, filters]) => [
        tabId,
        {
          ...filters,
          statuses: filters.statuses.filter((id) => id !== statusId),
        },
      ]),
  );
  return {
    ...state,
    contacts,
    customStatuses,
    statusLabelOverrides,
    statusOrder: state.statusOrder.filter((id) => id !== statusId),
    hiddenStatusIds: state.hiddenStatusIds.filter((id) => id !== statusId),
    tabFilters,
  };
}

export function renameStatus(state: StorageState, statusId: string, rawName: string): StorageState {
  const name = rawName.trim().replace(/\s+/g, ' ').slice(0, 32);
  if (!name) throw new Error('Status name cannot be empty.');

  const contacts = Object.values(state.contacts);
  const baseOptions = buildStatusOptions(state.customStatuses, contacts);
  const current = baseOptions.find((status) => status.id === statusId);
  if (!current) throw new Error('Status not found.');

  const displayedOptions = buildStatusOptions(
    state.customStatuses,
    contacts,
    state.statusLabelOverrides,
  );
  const normalizedName = normalizeText(name);
  if (
    displayedOptions.some(
      (status) => status.id !== statusId && normalizeText(status.label) === normalizedName,
    )
  ) {
    throw new Error('A status with this name already exists.');
  }

  const statusLabelOverrides = { ...state.statusLabelOverrides };
  if (normalizeText(current.label) === normalizedName) delete statusLabelOverrides[statusId];
  else statusLabelOverrides[statusId] = name;
  return { ...state, statusLabelOverrides };
}

export function updateStatusNavigation(
  state: StorageState,
  statusOrder: string[],
  hiddenStatusIds: string[],
): StorageState {
  const uniqueStrings = (values: string[]) => [
    ...new Set(values.map((value) => value.trim()).filter(Boolean)),
  ];
  return {
    ...state,
    statusOrder: uniqueStrings(statusOrder),
    hiddenStatusIds: uniqueStrings(hiddenStatusIds),
  };
}

export function deleteTag(
  state: StorageState,
  tagId: string,
  now = new Date().toISOString(),
): StorageState {
  if (!state.tags[tagId]) return state;
  const tags = { ...state.tags };
  delete tags[tagId];
  const contacts = Object.fromEntries(
    Object.entries(state.contacts).map(([id, contact]) => [
      id,
      contact.tagIds.includes(tagId)
        ? {
            ...contact,
            tagIds: contact.tagIds.filter((idValue) => idValue !== tagId),
            updatedAt: now,
          }
        : contact,
    ]),
  );
  const tabFilters = Object.fromEntries(
    Object.entries(state.tabFilters).map(([tabId, filters]) => [
      tabId,
      { ...filters, tagIds: filters.tagIds.filter((id) => id !== tagId) },
    ]),
  );
  return { ...state, contacts, tags, tabFilters };
}
