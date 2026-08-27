import {
  createEmptyState,
  createCustomStatus,
  createTag,
  deleteContact,
  deleteCustomStatus,
  deleteTag,
  patchContact,
  renameStatus,
  updateFollowUpPresets,
  updateStatusNavigation,
  updateTabFilters,
  upsertFromDetection,
} from '../src/background/repository';
import { EMPTY_FILTERS, type DetectedConversation } from '../src/shared/types';

const FIRST: DetectedConversation = {
  linkedinConversationKey: 'thread-1',
  linkedinConversationUrl: 'https://www.linkedin.com/messaging/thread/thread-1/',
  linkedinProfileUrl: 'https://linkedin.com/in/example/',
  name: 'Example Person',
  title: 'CIO',
  company: 'Example AB',
  profileImageUrl: 'https://media.example.test/current-user.png',
  lastActivityAt: '2026-08-01T10:00:00Z',
  lastOutboundAt: '2026-08-01T10:00:00Z',
  lastSender: 'me',
  warnings: [],
};

describe('storage repository', () => {
  it('does not persist an unseen contact during passive detection', () => {
    const state = createEmptyState();
    const result = upsertFromDetection(state, FIRST, false);
    expect(result.contact).toBeNull();
    expect(result.state).toBe(state);
  });

  it('permanently removes a contact without affecting the remaining workspace', () => {
    const saved = upsertFromDetection(createEmptyState(), FIRST, true);
    const contactId = saved.contact?.id ?? '';
    const deleted = deleteContact(saved.state, contactId);
    expect(deleted.contacts[contactId]).toBeUndefined();
    expect(deleteContact(deleted, contactId)).toBe(deleted);
  });

  it('deduplicates on profile URL and preserves user-owned fields during metadata refresh', () => {
    const first = upsertFromDetection(
      createEmptyState(),
      FIRST,
      true,
      {
        status: 'waiting',
        heat: 'ghost',
        nextFollowUpOn: '2026-08-20',
        archivedAt: '2026-08-02T10:00:00.000Z',
      },
      '2026-08-01T10:00:00.000Z',
    );
    const secondDetection: DetectedConversation = {
      ...FIRST,
      linkedinConversationKey: 'thread-renamed',
      linkedinConversationUrl: 'https://www.linkedin.com/messaging/thread/thread-renamed/',
      lastActivityAt: '2026-08-12T10:00:00Z',
      lastInboundAt: '2026-08-12T10:00:00Z',
      lastSender: 'contact',
      profileImageUrl: 'https://media.example.test/contact.png',
    };
    const second = upsertFromDetection(
      first.state,
      secondDetection,
      true,
      {},
      '2026-08-12T10:00:00.000Z',
    );
    expect(Object.keys(second.state.contacts)).toHaveLength(1);
    expect(second.contact).toMatchObject({
      status: 'waiting',
      heat: 'ghost',
      nextFollowUpOn: '2026-08-20',
      archivedAt: '2026-08-02T10:00:00.000Z',
      linkedinConversationKey: 'thread-renamed',
      lastSender: 'contact',
      lastInboundAt: '2026-08-12T10:00:00.000Z',
      profileImageUrl: 'https://media.example.test/contact.png',
    });
  });

  it('enforces tag identity, note length and cascading tag deletion', () => {
    const saved = upsertFromDetection(createEmptyState(), FIRST, true);
    const firstTag = createTag(saved.state, ' CIO ');
    const duplicate = createTag(firstTag.state, 'cio');
    expect(duplicate.tag.id).toBe(firstTag.tag.id);
    const contactId = saved.contact?.id ?? '';
    const patched = patchContact(duplicate.state, contactId, {
      tagIds: [firstTag.tag.id, 'missing'],
      note: 'x'.repeat(400),
    });
    expect(patched.contact.tagIds).toEqual([firstTag.tag.id]);
    expect(patched.contact.note).toHaveLength(280);
    const cleared = patchContact(patched.state, contactId, { note: '   ' });
    expect(cleared.contact.note).toBeUndefined();
    const deleted = deleteTag(cleared.state, firstTag.tag.id);
    expect(deleted.tags[firstTag.tag.id]).toBeUndefined();
    expect(deleted.contacts[contactId]?.tagIds).toEqual([]);
  });

  it('uses explicit null values to clear optional contact fields across Chrome messaging', () => {
    const saved = upsertFromDetection(createEmptyState(), FIRST, true);
    const contactId = saved.contact?.id ?? '';
    const populated = patchContact(saved.state, contactId, {
      heat: 'hot',
      archivedAt: '2026-08-14T10:00:00.000Z',
      nextFollowUpOn: '2026-08-20',
      note: 'Saved note',
    });
    const cleared = patchContact(populated.state, contactId, {
      heat: null,
      archivedAt: null,
      nextFollowUpOn: null,
      note: null,
    });

    expect(cleared.contact).not.toHaveProperty('heat');
    expect(cleared.contact).not.toHaveProperty('archivedAt');
    expect(cleared.contact).not.toHaveProperty('nextFollowUpOn');
    expect(cleared.contact).not.toHaveProperty('note');
  });

  it('creates case-insensitive custom statuses without duplicating defaults', () => {
    const first = createCustomStatus(createEmptyState(), ' Qualified ');
    const duplicate = createCustomStatus(first.state, 'qualified');
    expect(duplicate.status.id).toBe(first.status.id);
    expect(Object.keys(duplicate.state.customStatuses)).toHaveLength(1);

    const defaultStatus = createCustomStatus(duplicate.state, 'WAITING');
    expect(defaultStatus.status.id).toBe('waiting');
    expect(defaultStatus.state).toBe(duplicate.state);
  });

  it('stores at most five unique, ordered follow-up preset intervals', () => {
    const updated = updateFollowUpPresets(createEmptyState(), [30, 7, 7, 2, 14]);
    expect(updated.followUpPresets).toEqual([2, 7, 14, 30]);
    expect(() => updateFollowUpPresets(updated, [1, 2, 3, 4, 5, 6])).toThrow(
      'Choose no more than 5 follow-up intervals.',
    );
    expect(() => updateFollowUpPresets(updated, [0, 7])).toThrow(
      'Follow-up intervals must be whole days',
    );
  });

  it('stores sanitized filters per tab and removes deleted tag references', () => {
    const tagged = createTag(createEmptyState(), 'Decision maker');
    const saved = updateTabFilters(tagged.state, 'view:today', {
      followUp: ['overdue'],
      lastContactDays: [30, 7, 7],
      lastSenders: ['me'],
      statuses: ['waiting', 'unknown'],
      tagIds: [tagged.tag.id, 'missing'],
      heats: ['hot'],
    });

    expect(saved.tabFilters['view:today']).toEqual({
      followUp: ['overdue'],
      lastContactDays: [7, 30],
      lastSenders: ['me'],
      statuses: ['waiting'],
      tagIds: [tagged.tag.id],
      heats: ['hot'],
    });

    const deleted = deleteTag(saved, tagged.tag.id);
    expect(deleted.tabFilters['view:today']?.tagIds).toEqual([]);
    expect(() => updateTabFilters(deleted, 'view:not-a-tab', EMPTY_FILTERS)).toThrow(
      'Tab not found.',
    );
  });

  it('renames default status tabs, prevents duplicates and can restore the default name', () => {
    const renamed = renameStatus(createEmptyState(), 'waiting', '  Proposal sent  ');
    expect(renamed.statusLabelOverrides.waiting).toBe('Proposal sent');
    expect(() => renameStatus(renamed, 'waiting', 'New')).toThrow(
      'A status with this name already exists.',
    );

    const restored = renameStatus(renamed, 'waiting', 'Waiting');
    expect(restored.statusLabelOverrides.waiting).toBeUndefined();
  });

  it('deletes a custom status and safely moves its leads to New', () => {
    const saved = upsertFromDetection(createEmptyState(), FIRST, true);
    const custom = createCustomStatus(saved.state, 'Qualified');
    const contactId = saved.contact?.id ?? '';
    const assigned = patchContact(custom.state, contactId, { status: custom.status.id });
    const personalized = updateStatusNavigation(
      assigned.state,
      [custom.status.id, custom.status.id, 'new'],
      [custom.status.id, custom.status.id],
    );
    const renamed = renameStatus(personalized, custom.status.id, 'Priority lead');
    const customTab = updateTabFilters(renamed, `status:${custom.status.id}`, {
      ...EMPTY_FILTERS,
      heats: ['hot'],
    });
    const referenced = updateTabFilters(customTab, 'view:all', {
      ...EMPTY_FILTERS,
      statuses: [custom.status.id],
    });
    const deleted = deleteCustomStatus(referenced, custom.status.id, '2026-08-14T12:00:00.000Z');

    expect(deleted.customStatuses[custom.status.id]).toBeUndefined();
    expect(deleted.contacts[contactId]).toMatchObject({
      status: 'new',
      updatedAt: '2026-08-14T12:00:00.000Z',
    });
    expect(deleted.statusOrder).toEqual(['new']);
    expect(deleted.hiddenStatusIds).toEqual([]);
    expect(deleted.statusLabelOverrides[custom.status.id]).toBeUndefined();
    expect(deleted.tabFilters[`status:${custom.status.id}`]).toBeUndefined();
    expect(deleted.tabFilters['view:all']?.statuses).toEqual([]);
  });

  it('removes previously captured presence and device text from professional fields', () => {
    const saved = upsertFromDetection(createEmptyState(), FIRST, true);
    const contactId = saved.contact?.id ?? '';
    const corruptedState = {
      ...saved.state,
      contacts: {
        ...saved.state.contacts,
        [contactId]: {
          ...saved.state.contacts[contactId]!,
          name: 'Example Person Status is reachable Mobile • 19h ago',
          title: 'Status is reachable Mobile • 21h ago',
          company: 'Mobile',
        },
      },
    };
    const refreshed = upsertFromDetection(
      corruptedState,
      { ...FIRST, title: undefined, company: undefined },
      false,
    );
    expect(refreshed.contact?.title).toBeUndefined();
    expect(refreshed.contact?.company).toBeUndefined();
    expect(refreshed.contact?.name).toBe('Example Person');
  });
});
