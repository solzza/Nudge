import {
  buildStatusOptions,
  DEFAULT_STATUS_OPTIONS,
  mergeVisibleStatusOrder,
  orderStatusOptions,
  previewStatusReorder,
  statusEmoji,
} from '../src/shared/statuses';
import type { Contact, CustomStatus } from '../src/shared/types';

describe('status options', () => {
  it('starts with exactly the four product defaults', () => {
    expect(DEFAULT_STATUS_OPTIONS.map((status) => [status.id, status.emoji, status.label])).toEqual(
      [
        ['new', '🌱', 'New'],
        ['waiting', '⏳', 'Waiting'],
        ['in_process', '⚙️', 'In process'],
        ['meeting_booked', '📅', 'Meeting booked'],
      ],
    );
  });

  it('adds user-created and still-used legacy statuses after the defaults', () => {
    const custom: CustomStatus = {
      id: 'custom:qualified',
      name: 'Qualified',
      normalizedName: 'qualified',
      createdAt: '2026-08-14T10:00:00.000Z',
    };
    const legacyContact = {
      id: 'legacy',
      linkedinConversationKey: 'legacy',
      linkedinConversationUrl: 'https://www.linkedin.com/messaging/thread/legacy/',
      name: 'Legacy',
      tagIds: [],
      status: 'closed',
      createdAt: '2026-08-01T10:00:00.000Z',
      updatedAt: '2026-08-01T10:00:00.000Z',
    } satisfies Contact;
    const options = buildStatusOptions({ [custom.id]: custom }, [legacyContact]);
    expect(options.map((status) => status.label)).toEqual([
      'New',
      'Waiting',
      'In process',
      'Meeting booked',
      'Qualified',
      'Closed',
    ]);
    expect(options.map((status) => status.emoji)).toEqual(['🌱', '⏳', '⚙️', '📅', '✅', '🔒']);
    expect(options.map((status) => status.custom)).toEqual([
      false,
      false,
      false,
      false,
      true,
      false,
    ]);
  });

  it('chooses suitable emojis for common custom status names', () => {
    expect(statusEmoji('Proposal sent')).toBe('📄');
    expect(statusEmoji('Förhandling')).toBe('🤝');
    expect(statusEmoji('Something unique')).toBe('🏷️');
  });

  it('applies personal tab names without changing status identities', () => {
    const options = buildStatusOptions({}, [], { waiting: 'Proposal sent' });
    const waiting = options.find((status) => status.id === 'waiting');
    expect(waiting).toMatchObject({ id: 'waiting', label: 'Proposal sent', emoji: '📄' });
  });

  it('orders status tabs by the saved personal order', () => {
    expect(
      orderStatusOptions(DEFAULT_STATUS_OPTIONS, [
        'meeting_booked',
        'new',
        'waiting',
        'in_process',
      ]).map((status) => status.id),
    ).toEqual(['meeting_booked', 'new', 'waiting', 'in_process']);
  });

  it('moves neighboring tabs aside as a dragged tab crosses them', () => {
    expect(previewStatusReorder(['new', 'waiting', 'in_process'], 'new', 'waiting')).toEqual([
      'waiting',
      'new',
      'in_process',
    ]);
    expect(previewStatusReorder(['new', 'waiting', 'in_process'], 'in_process', 'waiting')).toEqual(
      ['new', 'in_process', 'waiting'],
    );
  });

  it('keeps hidden statuses in their stored slots when visible tabs are reordered', () => {
    expect(
      mergeVisibleStatusOrder(
        ['new', 'hidden', 'waiting', 'in_process'],
        ['in_process', 'new', 'waiting'],
      ),
    ).toEqual(['in_process', 'hidden', 'new', 'waiting']);
  });
});
