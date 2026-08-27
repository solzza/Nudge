import { defaultTabFilters, normalizeContactFilters, tabFilterId } from '../src/shared/tabFilters';

describe('tab filter defaults', () => {
  it('makes existing status tabs match their status while leaving fixed views open', () => {
    expect(defaultTabFilters('status', 'waiting').statuses).toEqual(['waiting']);
    expect(defaultTabFilters('today').statuses).toEqual([]);
    expect(tabFilterId('status', 'waiting')).toBe('status:waiting');
    expect(tabFilterId('missing')).toBe('view:missing');
  });

  it('normalizes filter values before they enter local storage', () => {
    expect(
      normalizeContactFilters(
        {
          followUp: ['overdue', 'invalid'],
          lastContactDays: [7, 7, -1],
          lastSenders: ['contact', 'someone'],
          statuses: ['waiting', 'missing'],
          tagIds: ['priority', 'missing'],
          heats: ['warm', 'boiling'],
        },
        new Set(['priority']),
        new Set(['waiting']),
      ),
    ).toEqual({
      followUp: ['overdue'],
      lastContactDays: [7],
      lastSenders: ['contact'],
      statuses: ['waiting'],
      tagIds: ['priority'],
      heats: ['warm'],
    });
  });
});
