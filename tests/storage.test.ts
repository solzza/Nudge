import { removeLegacySnooze } from '../src/background/storage';
import type { Contact, StorageState } from '../src/shared/types';

describe('storage migration', () => {
  it('removes legacy snooze state while preserving the follow-up date', () => {
    const contact = {
      id: 'legacy',
      linkedinConversationKey: 'legacy-thread',
      linkedinConversationUrl: 'https://www.linkedin.com/messaging/thread/legacy-thread/',
      name: 'Legacy Contact',
      tagIds: [],
      status: 'waiting',
      nextFollowUpOn: '2026-08-20',
      snoozedUntil: '2026-08-20',
      heats: ['cold', 'warm'],
      createdAt: '2026-08-01T10:00:00.000Z',
      updatedAt: '2026-08-01T10:00:00.000Z',
    } as Contact & { heats: ['cold', 'warm']; snoozedUntil: string };
    const state: StorageState = {
      schemaVersion: 1,
      contacts: { legacy: contact },
      tags: {},
      followUpPresets: [3, 7, 14, 30],
      customStatuses: {},
      statusLabelOverrides: {},
      statusOrder: [],
      hiddenStatusIds: [],
      tabFilters: {},
    };

    const migrated = removeLegacySnooze(state);
    expect(migrated.migrated).toBe(true);
    expect(migrated.state.contacts.legacy?.nextFollowUpOn).toBe('2026-08-20');
    expect(migrated.state.contacts.legacy?.heat).toBe('warm');
    expect(migrated.state.contacts.legacy).not.toHaveProperty('snoozedUntil');
    expect(migrated.state.contacts.legacy).not.toHaveProperty('heats');
  });

  it('adds personal status navigation settings to older stored state', () => {
    const legacyState = {
      schemaVersion: 1,
      contacts: {},
      tags: {},
      customStatuses: {},
    } as StorageState;

    const migrated = removeLegacySnooze(legacyState);
    expect(migrated.migrated).toBe(true);
    expect(migrated.state.statusOrder).toEqual([]);
    expect(migrated.state.hiddenStatusIds).toEqual([]);
    expect(migrated.state.statusLabelOverrides).toEqual({});
    expect(migrated.state.followUpPresets).toEqual([3, 7, 14, 30]);
    expect(migrated.state.tabFilters).toEqual({});
  });
});
