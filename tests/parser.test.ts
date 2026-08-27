import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { findLinkedInEmojiButton, parseLinkedInConversation } from '../src/content/parser';
import { detachNudgePlacement, placeNudgeNextToEmoji } from '../src/content/placement';

function fixture(name: string): string {
  return readFileSync(resolve(process.cwd(), 'tests/fixtures', name), 'utf8');
}

describe('LinkedIn parser adapter', () => {
  it('detects the latest inbound message and contact metadata', () => {
    document.body.innerHTML = fixture('linkedin-inbound.html');
    const result = parseLinkedInConversation(
      document,
      'https://www.linkedin.com/messaging/thread/fixture-inbound/',
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.detection).toMatchObject({
      name: 'Johan Fixture',
      title: 'CIO',
      company: 'Example Company',
      linkedinConversationKey: 'fixture-inbound',
      lastSender: 'contact',
      lastInboundAt: '2026-08-12T12:15:00.000Z',
      lastOutboundAt: '2026-08-10T08:30:00.000Z',
      profileImageUrl: 'https://media.example.test/johan.png',
    });
  });

  it('prefers the contact avatar and rejects the current user avatar', () => {
    document.body.innerHTML = fixture('linkedin-avatars.html');
    const result = parseLinkedInConversation(
      document,
      'https://www.linkedin.com/messaging/thread/fixture-avatars/',
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.detection.profileImageUrl).toBe('https://media.example.test/contact-fixture.png');

    document.querySelector('header img')?.remove();
    const withoutContactAvatar = parseLinkedInConversation(
      document,
      'https://www.linkedin.com/messaging/thread/fixture-avatars/',
    );
    expect(withoutContactAvatar.ok).toBe(true);
    if (!withoutContactAvatar.ok) return;
    expect(withoutContactAvatar.detection.profileImageUrl).toBeUndefined();
  });

  it('finds the active composer emoji button for Nudge placement', () => {
    document.body.innerHTML = fixture('linkedin-avatars.html');
    const emojiButton = findLinkedInEmojiButton(document);
    expect(emojiButton?.getAttribute('aria-label')).toBe('Open emoji picker');
    const host = document.createElement('span');
    if (emojiButton) placeNudgeNextToEmoji(host, emojiButton);
    const emojiWrapper = document.querySelector('.msg-form__emoji-toggle');
    expect(host.parentElement).toBe(emojiWrapper?.parentElement);
    expect(emojiWrapper?.contains(host)).toBe(false);
    expect(host.style.position).toBe('absolute');
    expect(host.style.left).toBe('8px');
    expect(host.style.zIndex).toBe('2147483646');
    expect(host.parentElement?.style.position).toBe('relative');

    detachNudgePlacement(host);
    expect(host.isConnected).toBe(false);
    expect(emojiWrapper?.parentElement?.style.position).toBe('');
  });

  it('recognizes Swedish self labels and self message classes', () => {
    document.body.innerHTML = fixture('linkedin-outbound-sv.html');
    const result = parseLinkedInConversation(document, 'https://www.linkedin.com/messaging/');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.detection.linkedinConversationKey).toBe(
      'urn:li:msg_conversation:fixture-outbound',
    );
    expect(result.detection.lastSender).toBe('me');
    expect(result.detection.title).toBe('Chefsjurist');
    expect(result.detection.company).toBe('Example AB');
  });

  it('uses the selected conversation row when LinkedIn keeps the SPA URL at /messaging', () => {
    document.body.innerHTML = fixture('linkedin-spa-base-route.html');
    const result = parseLinkedInConversation(document, 'https://www.linkedin.com/messaging');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.detection).toMatchObject({
      name: 'SPA Fixture',
      linkedinConversationKey: 'spa-active-thread',
      linkedinConversationUrl: 'https://www.linkedin.com/messaging/thread/spa-active-thread/',
    });
  });

  it('ignores a stale messaging overlay retained during SPA navigation', () => {
    document.body.innerHTML = fixture('linkedin-spa-stale-overlay.html');
    const url = 'https://www.linkedin.com/messaging/thread/current-thread/';
    const result = parseLinkedInConversation(document, url);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.detection).toMatchObject({
      name: 'Current Fixture',
      linkedinConversationKey: 'current-thread',
      title: 'CTO',
      company: 'Current Company',
    });
    expect(findLinkedInEmojiButton(document, url)?.getAttribute('aria-label')).toBe(
      'Current emoji picker',
    );
  });

  it('allows an empty conversation while reporting missing activity', () => {
    document.body.innerHTML = fixture('linkedin-empty.html');
    const result = parseLinkedInConversation(document, 'https://www.linkedin.com/messaging/');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.detection.warnings).toContain('No visible messages were found.');
    expect(result.detection.name).toBe('Empty Fixture');
    expect(result.detection.lastActivityAt).toBeUndefined();
    expect(result.detection.title).toBeUndefined();
    expect(result.detection.company).toBeUndefined();
  });

  it('keeps the latest visible sender when the newest timestamp is missing', () => {
    document.body.innerHTML = fixture('linkedin-inbound.html');
    const list = document.querySelector('.msg-s-message-list-container');
    list?.insertAdjacentHTML(
      'beforeend',
      '<li class="msg-s-message-list__event msg-s-message-list__event--self"><span class="msg-s-message-group__name">You</span></li>',
    );
    const result = parseLinkedInConversation(
      document,
      'https://www.linkedin.com/messaging/thread/fixture-inbound/',
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.detection.lastSender).toBe('me');
    expect(result.detection.lastActivityAt).toBe('2026-08-12T12:15:00.000Z');
    expect(result.detection.warnings).toContain('The latest timestamp could not be read.');
  });

  it('blocks saving when there is no stable conversation identity', () => {
    document.body.innerHTML =
      '<section class="msg-thread"><a class="msg-thread__link-to-profile" href="/in/example/">Example</a><ol class="msg-s-message-list-container"></ol></section>';
    const result = parseLinkedInConversation(document, 'https://www.linkedin.com/messaging/');
    expect(result).toMatchObject({ ok: false });
  });
});
