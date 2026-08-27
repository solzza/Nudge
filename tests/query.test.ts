import { EMPTY_FILTERS, type Contact, type ContactFilters } from '../src/shared/types';
import {
  contactMatchesFilters,
  contactMatchesSearch,
  countToday,
  selectContacts,
  sortContacts,
} from '../src/shared/query';

const NOW = new Date(2026, 7, 14, 10, 0);

function contact(id: string, values: Partial<Contact> = {}): Contact {
  return {
    id,
    linkedinConversationKey: `thread-${id}`,
    linkedinConversationUrl: `https://www.linkedin.com/messaging/thread/${id}/`,
    name: `Contact ${id}`,
    tagIds: [],
    status: 'contacted',
    createdAt: '2026-07-01T10:00:00.000Z',
    updatedAt: '2026-08-01T10:00:00.000Z',
    ...values,
  };
}

describe('contact queries', () => {
  it('shows active due contacts and excludes closed or future follow-ups from Today', () => {
    const contacts = [
      contact('due', { nextFollowUpOn: '2026-08-14' }),
      contact('overdue', { nextFollowUpOn: '2026-08-10' }),
      contact('closed', { status: 'closed', nextFollowUpOn: '2026-08-10' }),
      contact('future', { nextFollowUpOn: '2026-08-20' }),
    ];
    expect(
      selectContacts(contacts, 'today', EMPTY_FILTERS, 'most_overdue', NOW).map((item) => item.id),
    ).toEqual(['overdue', 'due']);
    expect(countToday(contacts, NOW)).toBe(2);
  });

  it('uses OR within a filter dimension and AND between dimensions', () => {
    const filters: ContactFilters = {
      ...EMPTY_FILTERS,
      statuses: ['contacted', 'replied'],
      tagIds: ['cio', 'legal'],
      lastSenders: ['me'],
    };
    expect(
      contactMatchesFilters(
        contact('match', { status: 'replied', tagIds: ['legal'], lastSender: 'me' }),
        filters,
        NOW,
      ),
    ).toBe(true);
    expect(
      contactMatchesFilters(
        contact('wrong-sender', { status: 'replied', tagIds: ['legal'], lastSender: 'contact' }),
        filters,
        NOW,
      ),
    ).toBe(false);
  });

  it('matches a single Heat value against any selected Heat filter', () => {
    const filters: ContactFilters = {
      ...EMPTY_FILTERS,
      heats: ['warm', 'ghost'],
    };
    expect(contactMatchesFilters(contact('ghost', { heat: 'ghost' }), filters, NOW)).toBe(true);
    expect(contactMatchesFilters(contact('no-match', { heat: 'hot' }), filters, NOW)).toBe(false);
  });

  it('searches people by name, title, or company without case or accent sensitivity', () => {
    const person = contact('search', {
      name: 'Sören Andersson',
      title: 'Chief Revenue Officer',
      company: 'Northstar AB',
    });
    expect(contactMatchesSearch(person, 'soren')).toBe(true);
    expect(contactMatchesSearch(person, 'REVENUE')).toBe(true);
    expect(contactMatchesSearch(person, 'northstar')).toBe(true);
    expect(contactMatchesSearch(person, 'finance')).toBe(false);
  });

  it('supports a status as a top-level list view', () => {
    const contacts = [
      contact('new', { status: 'new' }),
      contact('waiting', { status: 'waiting' }),
      contact('custom', { status: 'custom:qualified' }),
    ];
    expect(
      selectContacts(contacts, 'status', EMPTY_FILTERS, 'follow_up', NOW, 'custom:qualified').map(
        (item) => item.id,
      ),
    ).toEqual(['custom']);
  });

  it('shows active contacts missing a tag or follow-up in the Missing view', () => {
    const contacts = [
      contact('complete', { tagIds: ['priority'], nextFollowUpOn: '2026-08-20' }),
      contact('no-tag', { nextFollowUpOn: '2026-08-20' }),
      contact('no-follow-up', { tagIds: ['priority'] }),
      contact('missing-both'),
      contact('archived-missing', { archivedAt: '2026-08-12T10:00:00.000Z' }),
      contact('closed-missing', { status: 'closed' }),
    ];

    expect(
      selectContacts(contacts, 'missing', EMPTY_FILTERS, 'name', NOW).map((item) => item.id),
    ).toEqual(['missing-both', 'no-follow-up', 'no-tag']);
  });

  it('sorts oldest contacts by when they were added, not by LinkedIn activity', () => {
    const contacts = [
      contact('newer', {
        name: 'Newer contact',
        createdAt: '2026-08-10T10:00:00.000Z',
        lastActivityAt: '2026-07-01T10:00:00.000Z',
      }),
      contact('oldest', {
        name: 'Oldest contact',
        createdAt: '2026-06-01T10:00:00.000Z',
        lastActivityAt: '2026-08-14T10:00:00.000Z',
      }),
    ];

    expect(sortContacts(contacts, 'oldest_contact').map((item) => item.id)).toEqual([
      'oldest',
      'newer',
    ]);
    expect(sortContacts(contacts, 'oldest_contact', 'descending').map((item) => item.id)).toEqual([
      'newer',
      'oldest',
    ]);
  });

  it('sorts latest activity by the newest available activity timestamp', () => {
    const contacts = [
      contact('unknown', { name: 'A no activity' }),
      contact('outbound', {
        name: 'Outbound',
        lastOutboundAt: '2026-08-12T10:00:00.000Z',
      }),
      contact('inbound', {
        name: 'Inbound',
        lastActivityAt: 'invalid legacy value',
        lastInboundAt: '2026-08-14T10:00:00.000Z',
      }),
    ];

    expect(sortContacts(contacts, 'latest_activity').map((item) => item.id)).toEqual([
      'inbound',
      'outbound',
      'unknown',
    ]);
    expect(sortContacts(contacts, 'latest_activity', 'ascending').map((item) => item.id)).toEqual([
      'outbound',
      'inbound',
      'unknown',
    ]);
  });

  it('hides archived leads everywhere except Archived and excludes them from the badge', () => {
    const contacts = [
      contact('active', { status: 'new', nextFollowUpOn: '2026-08-14' }),
      contact('archived', {
        status: 'new',
        nextFollowUpOn: '2026-08-10',
        archivedAt: '2026-08-12T10:00:00.000Z',
      }),
    ];

    expect(selectContacts(contacts, 'all', EMPTY_FILTERS, 'name').map((item) => item.id)).toEqual([
      'active',
    ]);
    expect(
      selectContacts(contacts, 'status', EMPTY_FILTERS, 'name', NOW, 'new').map((item) => item.id),
    ).toEqual(['active']);
    expect(
      selectContacts(contacts, 'archived', EMPTY_FILTERS, 'name').map((item) => item.id),
    ).toEqual(['archived']);
    expect(countToday(contacts, NOW)).toBe(1);
  });
});
