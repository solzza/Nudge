import {
  conversationIsSelected,
  findConversationListItems,
  openConversationFromList,
  syncConversationBadges,
} from '../src/content/conversationBadges';
import type { Contact } from '../src/shared/types';

function savedContact(values: Partial<Contact> = {}): Contact {
  return {
    id: 'saved-contact',
    linkedinConversationKey: 'thread-saved',
    linkedinConversationUrl: 'https://www.linkedin.com/messaging/thread/thread-saved/',
    linkedinProfileUrl: 'https://www.linkedin.com/in/saved-person/',
    name: 'Saved Person',
    tagIds: [],
    status: 'new',
    createdAt: '2026-08-14T10:00:00.000Z',
    updatedAt: '2026-08-14T10:00:00.000Z',
    ...values,
  };
}

describe('LinkedIn conversation-list Nudge badges', () => {
  it('marks only saved conversation rows and never duplicates the badge', () => {
    document.body.innerHTML = `
      <ul class="msg-conversations-container__conversations-list">
        <li class="msg-conversation-listitem" data-conversation-urn="urn:li:msg:thread-saved">
          <a href="https://www.linkedin.com/messaging/thread/thread-saved/">Saved Person</a>
        </li>
        <li class="msg-conversation-listitem">
          <a href="https://www.linkedin.com/messaging/thread/thread-other/">Other Person</a>
        </li>
      </ul>
    `;

    expect(findConversationListItems(document)).toHaveLength(2);
    syncConversationBadges(document, [savedContact()], 'chrome-extension://nudge/icon.png');
    syncConversationBadges(document, [savedContact()], 'chrome-extension://nudge/icon.png');

    const rows = document.querySelectorAll<HTMLElement>('.msg-conversation-listitem');
    const savedSurface = rows[0]?.querySelector<HTMLElement>('a');
    expect(savedSurface?.querySelectorAll('.nudge-saved-conversation-badge')).toHaveLength(1);
    expect(savedSurface?.style.position).toBe('relative');
    expect(rows[1]?.querySelector('.nudge-saved-conversation-badge')).toBeNull();

    syncConversationBadges(document, [savedContact()], 'chrome-extension://current/icon.png');
    expect(
      savedSurface?.querySelector<HTMLImageElement>('.nudge-saved-conversation-badge img')?.src,
    ).toBe('chrome-extension://current/icon.png');
  });

  it('can match a saved profile URL and removes stale badges cleanly', () => {
    document.body.innerHTML = `
      <ul data-view-name="conversation-list">
        <li data-view-name="conversation-list-item">
          <a href="https://www.linkedin.com/messaging/thread/a-different-key/">Conversation</a>
          <a href="https://linkedin.com/in/saved-person/">Saved Person</a>
        </li>
      </ul>
    `;

    const row = document.querySelector<HTMLElement>('[data-view-name="conversation-list-item"]')!;
    syncConversationBadges(document, [savedContact()], 'chrome-extension://nudge/icon.png');
    expect(
      row.querySelector('a[href*="/messaging/thread"] .nudge-saved-conversation-badge'),
    ).toBeTruthy();

    syncConversationBadges(document, [], 'chrome-extension://nudge/icon.png');
    expect(row.querySelector('.nudge-saved-conversation-badge')).toBeNull();
    expect(row.querySelector<HTMLElement>('a[href*="/messaging/thread"]')?.style.position).toBe('');
  });

  it('falls back to an exact unique participant name when LinkedIn omits stable row links', () => {
    document.body.innerHTML = `
      <div data-view-name="conversation-list">
        <div role="listitem">
          <span class="msg-conversation-listitem__participant-names">Saved Person</span>
        </div>
      </div>
    `;

    syncConversationBadges(document, [savedContact()], 'chrome-extension://nudge/icon.png');
    expect(
      document.querySelector('[role="listitem"] .nudge-saved-conversation-badge'),
    ).toBeTruthy();

    syncConversationBadges(
      document,
      [savedContact(), savedContact({ id: 'duplicate', linkedinConversationKey: 'duplicate' })],
      'chrome-extension://nudge/icon.png',
    );
    expect(document.querySelector('[role="listitem"] .nudge-saved-conversation-badge')).toBeNull();
  });

  it('embeds the badge without changing the row layout or click behavior', () => {
    document.body.innerHTML = `
      <div data-view-name="conversation-list">
        <div role="listitem">
          <a href="https://www.linkedin.com/messaging/thread/thread-saved/">Saved Person</a>
        </div>
      </div>
    `;
    const surface = document.querySelector<HTMLAnchorElement>('a[href*="/messaging/thread"]')!;

    syncConversationBadges(document, [savedContact()], 'data:image/png;base64,fixture');
    const badge = surface.querySelector<HTMLElement>(':scope > .nudge-saved-conversation-badge')!;
    expect(badge.parentElement).toBe(surface);
    expect(surface.style.position).toBe('relative');
    expect(badge.style.position).toBe('absolute');
    expect(badge.style.right).toBe('6px');
    expect(badge.style.bottom).toBe('5px');
    expect(badge.style.display).toBe('grid');
    expect(badge.style.pointerEvents).toBe('none');
  });

  it("opens a matching loaded conversation through LinkedIn's own row click", () => {
    document.body.innerHTML = `
      <div data-view-name="conversation-list">
        <div role="listitem" data-conversation-urn="urn:li:msg:thread-saved">
          <a href="https://www.linkedin.com/messaging/thread/thread-saved/">Saved Person</a>
        </div>
      </div>
    `;
    const link = document.querySelector<HTMLAnchorElement>('a')!;
    const click = vi.spyOn(link, 'click').mockImplementation(() => undefined);

    expect(openConversationFromList(document, savedContact())).toBe(true);
    expect(click).toHaveBeenCalledOnce();
    expect(
      openConversationFromList(
        document,
        savedContact({
          linkedinConversationKey: 'missing-thread',
          linkedinConversationUrl: 'https://www.linkedin.com/messaging/thread/missing-thread/',
          linkedinProfileUrl: 'https://www.linkedin.com/in/missing-person/',
          name: 'Someone Else',
        }),
      ),
    ).toBe(false);
  });

  it('confirms the row only after LinkedIn marks the conversation as selected', () => {
    document.body.innerHTML = `
      <div data-view-name="conversation-list">
        <div role="listitem" data-conversation-urn="urn:li:msg:thread-saved">
          <div role="button" tabindex="0">
            <span data-view-name="conversation-list-item-name">Saved Person</span>
          </div>
        </div>
      </div>
    `;
    const row = document.querySelector<HTMLElement>('[role="listitem"]')!;

    expect(conversationIsSelected(document, savedContact())).toBe(false);
    row.setAttribute('aria-selected', 'true');
    expect(conversationIsSelected(document, savedContact())).toBe(true);
  });
});
