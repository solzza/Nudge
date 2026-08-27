import { STORAGE_KEY } from '../shared/constants';
import { normalizeFollowUpPresetDays } from '../shared/followUpPresets';
import { isValidTabFilterId, normalizeContactFilters } from '../shared/tabFilters';
import { buildStatusOptions } from '../shared/statuses';
import type { Contact, Heat, StorageState } from '../shared/types';
import { createEmptyState } from './repository';

type LegacyContact = Contact & { heats?: Heat[]; snoozedUntil?: string };

export function removeLegacySnooze(state: StorageState): {
  state: StorageState;
  migrated: boolean;
} {
  let migrated =
    !state.customStatuses ||
    !state.statusLabelOverrides ||
    !Array.isArray(state.statusOrder) ||
    !Array.isArray(state.hiddenStatusIds) ||
    !Array.isArray(state.followUpPresets) ||
    !state.tabFilters;
  const followUpPresets = normalizeFollowUpPresetDays(state.followUpPresets);
  if (JSON.stringify(followUpPresets) !== JSON.stringify(state.followUpPresets)) migrated = true;
  const contacts = Object.fromEntries(
    Object.entries(state.contacts).map(([id, contact]) => {
      const next: LegacyContact = { ...contact };
      if (Object.prototype.hasOwnProperty.call(next, 'snoozedUntil')) {
        delete next.snoozedUntil;
        migrated = true;
      }
      if (Array.isArray(next.heats)) {
        const latestHeat = next.heats.at(-1);
        if (latestHeat) next.heat = latestHeat;
        delete next.heats;
        migrated = true;
      }
      return [id, next];
    }),
  );
  const validStatusIds = new Set(
    buildStatusOptions(state.customStatuses ?? {}, Object.values(contacts)).map(
      (status) => status.id,
    ),
  );
  const validTagIds = new Set(Object.keys(state.tags));
  const tabFilters = Object.fromEntries(
    Object.entries(state.tabFilters ?? {})
      .filter(([tabId]) => isValidTabFilterId(tabId, validStatusIds))
      .map(([tabId, filters]) => [
        tabId,
        normalizeContactFilters(filters, validTagIds, validStatusIds),
      ]),
  );
  if (JSON.stringify(tabFilters) !== JSON.stringify(state.tabFilters ?? {})) migrated = true;
  return {
    state: migrated
      ? {
          ...state,
          contacts,
          followUpPresets,
          customStatuses: state.customStatuses ?? {},
          statusLabelOverrides: state.statusLabelOverrides ?? {},
          statusOrder: state.statusOrder ?? [],
          hiddenStatusIds: state.hiddenStatusIds ?? [],
          tabFilters,
        }
      : state,
    migrated,
  };
}

export async function readState(): Promise<StorageState> {
  const values = await chrome.storage.local.get(STORAGE_KEY);
  const stored = values[STORAGE_KEY] as StorageState | undefined;
  if (!stored || stored.schemaVersion !== 1 || !stored.contacts || !stored.tags) {
    return createEmptyState();
  }
  const normalized = removeLegacySnooze(stored);
  if (normalized.migrated) {
    await chrome.storage.local.set({ [STORAGE_KEY]: normalized.state });
  }
  return normalized.state;
}

export async function writeState(state: StorageState): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEY]: state });
}
