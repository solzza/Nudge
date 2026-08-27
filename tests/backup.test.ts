import { restoreStateFromBackup } from '../src/background/backup';

describe('Nudge backup import', () => {
  it('restores and sanitizes a versioned backup without dangling tag references', () => {
    const restored = restoreStateFromBackup({
      format: 'nudge-backup',
      backupVersion: 1,
      exportedAt: '2026-08-14T10:00:00.000Z',
      state: {
        schemaVersion: 1,
        contacts: {
          contact: {
            id: 'different-id',
            linkedinConversationKey: 'thread-1',
            linkedinConversationUrl: 'https://www.linkedin.com/messaging/thread/thread-1/',
            name: 'Alex Morgan',
            tagIds: ['tag', 'missing'],
            status: 'waiting',
            heat: 'hot',
            note: `  ${'x'.repeat(300)}  `,
            createdAt: '2026-08-01T10:00:00.000Z',
            updatedAt: '2026-08-14T10:00:00.000Z',
          },
        },
        tags: {
          tag: {
            id: 'different-tag-id',
            name: '  Decision   maker  ',
            normalizedName: 'ignored',
            createdAt: '2026-08-01T10:00:00.000Z',
          },
        },
        followUpPresets: [14, 2, 14, -1, 5000],
        customStatuses: {},
        statusLabelOverrides: { waiting: '  On   hold  ' },
        statusOrder: ['waiting', 'waiting', 'new'],
        hiddenStatusIds: ['meeting_booked'],
        tabFilters: {
          'view:today': {
            followUp: ['overdue', 'invalid'],
            lastContactDays: [14, 14],
            lastSenders: ['me'],
            statuses: ['waiting', 'missing'],
            tagIds: ['tag', 'missing'],
            heats: ['hot'],
          },
          'view:unknown': { tagIds: ['tag'] },
        },
      },
    });

    expect(restored.contacts.contact).toMatchObject({
      id: 'contact',
      tagIds: ['tag'],
      heat: 'hot',
      note: 'x'.repeat(280),
    });
    expect(restored.tags.tag).toMatchObject({
      id: 'tag',
      name: 'Decision maker',
      normalizedName: 'decision maker',
    });
    expect(restored.statusLabelOverrides.waiting).toBe('On hold');
    expect(restored.statusOrder).toEqual(['waiting', 'new']);
    expect(restored.followUpPresets).toEqual([2, 14]);
    expect(restored.tabFilters).toEqual({
      'view:today': {
        followUp: ['overdue'],
        lastContactDays: [14],
        lastSenders: ['me'],
        statuses: ['waiting'],
        tagIds: ['tag'],
        heats: ['hot'],
      },
    });
  });

  it('rejects malformed or unsupported backups instead of partially importing them', () => {
    expect(() => restoreStateFromBackup({ format: 'nudge-backup', state: {} })).toThrow(
      'This backup version is not supported.',
    );
    expect(() =>
      restoreStateFromBackup({ schemaVersion: 1, contacts: {}, tags: 'broken' }),
    ).toThrow('Invalid backup: contacts or tags are missing.');
  });
});
