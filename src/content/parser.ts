import {
  conversationKeyFromUrl,
  normalizeLinkedInConversationUrl,
  normalizeLinkedInUrl,
} from '../shared/identity';
import { cleanContactName, parseProfessionalSubtitle } from '../shared/professional';
import type { DetectedConversation, LastSender } from '../shared/types';

export const LINKEDIN_SELECTORS = {
  messageList: [
    '.msg-s-message-list-container',
    '.msg-s-message-list',
    '[data-view-name="message-list"]',
    '[data-view-name="conversation-detail"] [role="log"]',
  ],
  conversationPane: [
    '[data-view-name="conversation-detail"]',
    '.msg-thread',
    '.msg-convo-wrapper',
    '.msg-s-message-list-container',
  ],
  activeConversationItem: [
    '.msg-conversation-listitem--active',
    '.msg-conversation-listitem--is-active',
    '.msg-conversation-card--active',
    '.msg-conversations-container__convo-item--active',
    '[data-view-name*="conversation-list-item"][aria-current]',
    '[data-view-name*="conversation-list-item"][aria-selected="true"]',
    '[role="listitem"][aria-current]',
    '[role="listitem"][aria-selected="true"]',
    'a[aria-current][href*="/messaging/thread/"]',
  ],
  profileLink: [
    '.msg-thread__link-to-profile',
    '[data-view-name="conversation-detail"] a[href*="/in/"]',
    '.msg-entity-lockup__entity-title a[href*="/in/"]',
  ],
  name: [
    '.msg-thread__link-to-profile',
    '.msg-entity-lockup__entity-title',
    '[data-view-name="conversation-detail"] h2',
    '.msg-thread h2',
  ],
  subtitle: [
    '.msg-thread__entity-lockup .artdeco-entity-lockup__subtitle',
    '.msg-entity-lockup__entity-subtitle',
    '[data-view-name="conversation-detail"] .artdeco-entity-lockup__subtitle',
    '[data-view-name="conversation-detail"] [data-anonymize="headline"]',
    '[data-view-name="conversation-detail"] [data-field="headline"]',
    '.msg-thread [class*="entity-lockup__subtitle"]',
  ],
  emojiButton: [
    'button.msg-form__emoji-toggle',
    '.msg-form__emoji-toggle button',
    '[data-view-name="message-composer"] button[aria-label*="emoji" i]',
    '.msg-form button[aria-label*="emoji" i]',
    'button[aria-label*="emoji" i]',
  ],
  messages: [
    '.msg-s-message-list__event',
    '.msg-s-event-listitem',
    '[data-event-urn]',
    '[data-view-name="message-list"] > li',
  ],
  sender: [
    '.msg-s-message-group__name',
    '.msg-s-message-group__profile-link',
    '[data-view-name="message-sender"]',
    '[data-sender-name]',
  ],
  timestamp: [
    'time[datetime]',
    '[data-time]',
    '[data-timestamp]',
    '.msg-s-message-group__timestamp',
  ],
} as const;

export type ParseResult =
  { ok: true; detection: DetectedConversation } | { ok: false; error: string };

function queryFirst(root: ParentNode, selectors: readonly string[]): Element | null {
  for (const selector of selectors) {
    const element = root.querySelector(selector);
    if (element) return element;
  }
  return null;
}

function queryAll(root: ParentNode, selectors: readonly string[]): Element[] {
  for (const selector of selectors) {
    const elements = [...root.querySelectorAll(selector)];
    if (elements.length > 0) return elements;
  }
  return [];
}

function cleanText(value: string | null | undefined): string | undefined {
  const cleaned = value?.replace(/\s+/g, ' ').trim();
  return cleaned || undefined;
}

function closestConversationPane(messageList: Element): Element {
  for (const selector of LINKEDIN_SELECTORS.conversationPane) {
    const pane = messageList.closest(selector);
    if (pane) return pane;
  }
  return messageList.parentElement ?? messageList;
}

function hasHiddenAncestor(element: Element): boolean {
  let current: Element | null = element;
  while (current) {
    if (
      current.hasAttribute('hidden') ||
      current.getAttribute('aria-hidden') === 'true' ||
      (current instanceof HTMLElement &&
        (current.style.display === 'none' || current.style.visibility === 'hidden'))
    ) {
      return true;
    }
    current = current.parentElement;
  }
  return false;
}

function identityContainsKey(identity: string, key: string): boolean {
  let decodedIdentity = identity;
  try {
    decodedIdentity = decodeURIComponent(identity);
  } catch {
    // LinkedIn URNs are normally not URL encoded, so the original value is still useful.
  }
  return (
    decodedIdentity === key ||
    decodedIdentity.endsWith(`:${key}`) ||
    decodedIdentity.includes(`:${key}:`) ||
    decodedIdentity.includes(`(${key},`) ||
    decodedIdentity.includes(`,${key})`)
  );
}

function findConversationPane(document: Document, currentUrl?: string): ParentNode {
  const messageLists = [
    ...new Set(
      LINKEDIN_SELECTORS.messageList.flatMap((selector) => [
        ...document.querySelectorAll(selector),
      ]),
    ),
  ];
  if (messageLists.length === 0) return document;

  const expectedKey = currentUrl ? conversationKeyFromUrl(currentUrl) : undefined;
  const candidates = messageLists.map((messageList, index) => {
    const pane = closestConversationPane(messageList);
    let score = index;
    if (hasHiddenAncestor(pane)) score -= 1000;
    if (
      pane.closest(
        '.msg-overlay-conversation-bubble, .msg-overlay-list-bubble, [data-view-name="messaging-overlay"]',
      )
    ) {
      score -= 500;
    }
    if (pane.closest('main, [role="main"], .scaffold-layout__main')) score += 100;
    if (queryFirst(pane, LINKEDIN_SELECTORS.emojiButton)) score += 40;
    if (
      queryFirst(pane, LINKEDIN_SELECTORS.profileLink) ??
      queryFirst(pane, LINKEDIN_SELECTORS.name)
    ) {
      score += 20;
    }
    const paneKey = conversationKeyFromPane(pane);
    if (expectedKey && paneKey && identityContainsKey(paneKey, expectedKey)) score += 300;
    return { pane, score };
  });

  candidates.sort((a, b) => b.score - a.score);
  return candidates[0]?.pane ?? document;
}

function parseTimestamp(element: Element): string | undefined {
  const candidates = [
    element.getAttribute('datetime'),
    element.getAttribute('data-time'),
    element.getAttribute('data-timestamp'),
    element.getAttribute('aria-label'),
    cleanText(element.textContent),
  ];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const numeric = Number(candidate);
    if (Number.isFinite(numeric) && numeric > 1_000_000_000) {
      const milliseconds = numeric < 10_000_000_000 ? numeric * 1000 : numeric;
      return new Date(milliseconds).toISOString();
    }
    const parsed = Date.parse(candidate);
    if (!Number.isNaN(parsed)) return new Date(parsed).toISOString();
  }
  return undefined;
}

function detectSender(message: Element): LastSender | undefined {
  if (
    message.matches('[data-sender="self"], [data-is-self="true"]') ||
    message.querySelector('[data-sender="self"], [data-is-self="true"]') ||
    message.classList.contains('msg-s-message-list__event--self') ||
    message.querySelector('.msg-s-message-group--is-self')
  ) {
    return 'me';
  }
  const senderElement = queryFirst(message, LINKEDIN_SELECTORS.sender);
  const sender = cleanText(
    senderElement?.getAttribute('data-sender-name') ??
      senderElement?.getAttribute('aria-label') ??
      senderElement?.textContent,
  );
  if (!sender) return undefined;
  return /^(you|du)(?:\s|$)/i.test(sender) ? 'me' : 'contact';
}

function imageUrl(image: HTMLImageElement): string | undefined {
  const srcset = image.getAttribute('srcset')?.split(',').at(-1)?.trim().split(/\s+/)[0];
  const candidate =
    image.getAttribute('data-delayed-url') ??
    image.getAttribute('data-src') ??
    srcset ??
    image.getAttribute('src');
  if (!candidate) return undefined;
  try {
    const url = new URL(candidate, window.location.href);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

function profileImageFromPane(
  pane: ParentNode,
  profileLink: HTMLAnchorElement | null,
  name: string,
): string | undefined {
  const images = [...pane.querySelectorAll('img')];
  if (images.length === 0) return undefined;

  const messageSelector = LINKEDIN_SELECTORS.messages.join(',');
  const selfImageUrls = new Set(
    images
      .filter((image) => {
        const message = image.closest(messageSelector);
        return Boolean(message && detectSender(message) === 'me');
      })
      .map(imageUrl)
      .filter((value): value is string => Boolean(value)),
  );
  const profileUrl = profileLink?.href ? normalizeLinkedInUrl(profileLink.href) : undefined;
  const identityContainer = profileLink?.closest(
    'header, .msg-thread__entity-lockup, .msg-entity-lockup, .artdeco-entity-lockup, [data-view-name="conversation-header"]',
  );
  const normalizedName = name.toLocaleLowerCase();

  const ranked = images
    .map((image) => {
      const url = imageUrl(image);
      if (!url || selfImageUrls.has(url)) return { url, score: -1 };
      const message = image.closest(messageSelector);
      const sender = message ? detectSender(message) : undefined;
      if (sender === 'me' || image.closest('.msg-form, [data-view-name="message-composer"]')) {
        return { url, score: -1 };
      }

      let score = 0;
      if (identityContainer?.contains(image)) score += 100;
      if (profileLink?.contains(image)) score += 120;
      if (image.closest('header, [data-view-name="conversation-header"]')) score += 40;
      if ((image.getAttribute('alt') ?? '').toLocaleLowerCase().includes(normalizedName))
        score += 60;
      if (sender === 'contact') score += 25;

      const imageProfileLink = image.closest('a[href*="/in/"]') as HTMLAnchorElement | null;
      if (imageProfileLink?.href && profileUrl) {
        if (normalizeLinkedInUrl(imageProfileLink.href) !== profileUrl) return { url, score: -1 };
        score += 100;
      }
      return { url, score };
    })
    .filter((candidate): candidate is { url: string; score: number } => Boolean(candidate.url))
    .sort((a, b) => b.score - a.score);

  return ranked[0] && ranked[0].score > 0 ? ranked[0].url : undefined;
}

function extractMessages(pane: ParentNode): Array<{ sender?: LastSender; timestamp?: string }> {
  return queryAll(pane, LINKEDIN_SELECTORS.messages).map((message) => {
    const timeElement = queryFirst(message, LINKEDIN_SELECTORS.timestamp);
    return {
      sender: detectSender(message),
      timestamp: timeElement ? parseTimestamp(timeElement) : undefined,
    };
  });
}

function conversationKeyFromPane(pane: ParentNode): string | undefined {
  if (!(pane instanceof Element)) return undefined;
  const attributes = ['data-conversation-urn', 'data-thread-urn', 'data-conversation-id'];
  for (const attribute of attributes) {
    const value =
      pane.getAttribute(attribute) ?? pane.querySelector(`[${attribute}]`)?.getAttribute(attribute);
    if (value && value !== 'new') return value;
  }
  const urn =
    pane.getAttribute('data-urn') ?? pane.querySelector('[data-urn]')?.getAttribute('data-urn');
  if (urn && /(?:conversation|thread)/i.test(urn) && urn.toLocaleLowerCase() !== 'new') return urn;
  return undefined;
}

type ConversationIdentity = {
  key?: string;
  url?: string;
};

function identityFromConversationItem(item: Element): ConversationIdentity {
  const link = (
    item.matches('a[href*="/messaging/thread/"]')
      ? item
      : item.querySelector('a[href*="/messaging/thread/"]')
  ) as HTMLAnchorElement | null;
  if (link?.href) {
    const key = conversationKeyFromUrl(link.href);
    if (key && key.toLocaleLowerCase() !== 'new') {
      return { key, url: normalizeLinkedInConversationUrl(link.href) };
    }
  }

  const identityRoot =
    item.closest(
      'li, [role="listitem"], [data-view-name*="conversation-list-item"], .msg-conversation-listitem, .msg-conversation-card, .msg-conversations-container__convo-item',
    ) ?? item;
  const key = conversationKeyFromPane(identityRoot);
  return key ? { key } : {};
}

function activeConversationIdentity(document: Document): ConversationIdentity {
  for (const selector of LINKEDIN_SELECTORS.activeConversationItem) {
    const selected = document.querySelector(selector);
    if (!selected) continue;
    const identity = identityFromConversationItem(selected);
    if (identity.key) return identity;
  }
  return {};
}

export function isLinkedInMessagingUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.hostname === 'linkedin.com' || url.hostname.endsWith('.linkedin.com')) &&
      url.pathname.startsWith('/messaging')
    );
  } catch {
    return false;
  }
}

export function findLinkedInEmojiButton(
  document: Document,
  currentUrl = document.location.href,
): HTMLElement | null {
  const pane = findConversationPane(document, currentUrl);
  return (
    (queryFirst(pane, LINKEDIN_SELECTORS.emojiButton) as HTMLElement | null) ??
    (queryFirst(document, LINKEDIN_SELECTORS.emojiButton) as HTMLElement | null)
  );
}

export function parseLinkedInConversation(document: Document, currentUrl: string): ParseResult {
  if (!isLinkedInMessagingUrl(currentUrl)) {
    return { ok: false, error: 'Open LinkedIn Messaging to use Nudge.' };
  }

  const pane = findConversationPane(document, currentUrl);
  const profileLink = queryFirst(pane, LINKEDIN_SELECTORS.profileLink) as HTMLAnchorElement | null;
  const nameElement = profileLink ?? queryFirst(pane, LINKEDIN_SELECTORS.name);
  const name = cleanContactName(
    cleanText(nameElement?.textContent ?? nameElement?.getAttribute('aria-label')),
  );
  const urlConversationKey = conversationKeyFromUrl(currentUrl);
  const selectedConversation = activeConversationIdentity(document);
  const conversationKey =
    urlConversationKey ?? conversationKeyFromPane(pane) ?? selectedConversation.key;

  if (!name) {
    return { ok: false, error: 'Open a conversation so Nudge can detect the contact.' };
  }
  if (!conversationKey || conversationKey.toLocaleLowerCase() === 'new') {
    return {
      ok: false,
      error: 'Nudge could not find a stable conversation identifier. Try reopening the chat.',
    };
  }

  const subtitle = cleanText(queryFirst(pane, LINKEDIN_SELECTORS.subtitle)?.textContent);
  const { title, company } = parseProfessionalSubtitle(subtitle);
  const profileImageUrl = profileImageFromPane(pane, profileLink, name);
  const messages = extractMessages(pane);
  const withTimestamps = messages.filter(
    (message): message is { sender?: LastSender; timestamp: string } => Boolean(message.timestamp),
  );
  const latestVisibleMessage = messages.at(-1);
  const latestTimestampedMessage = withTimestamps.at(-1);
  const lastInboundAt = withTimestamps
    .filter((message) => message.sender === 'contact')
    .map((message) => message.timestamp)
    .at(-1);
  const lastOutboundAt = withTimestamps
    .filter((message) => message.sender === 'me')
    .map((message) => message.timestamp)
    .at(-1);
  const warnings: string[] = [];
  if (messages.length === 0) warnings.push('No visible messages were found.');
  if (messages.length > 0 && !latestVisibleMessage?.sender)
    warnings.push('The latest sender could not be identified.');
  if (messages.length > 0 && !latestVisibleMessage?.timestamp)
    warnings.push('The latest timestamp could not be read.');

  const detection: DetectedConversation = {
    linkedinConversationKey: conversationKey,
    linkedinConversationUrl: normalizeLinkedInConversationUrl(
      urlConversationKey ? currentUrl : (selectedConversation.url ?? currentUrl),
    ),
    name,
    warnings,
  };
  if (profileLink?.href) detection.linkedinProfileUrl = normalizeLinkedInUrl(profileLink.href);
  if (title) detection.title = title;
  if (company) detection.company = company;
  if (profileImageUrl) detection.profileImageUrl = profileImageUrl;
  if (latestVisibleMessage?.timestamp ?? latestTimestampedMessage?.timestamp) {
    detection.lastActivityAt =
      latestVisibleMessage?.timestamp ?? latestTimestampedMessage?.timestamp;
  }
  if (lastInboundAt) detection.lastInboundAt = lastInboundAt;
  if (lastOutboundAt) detection.lastOutboundAt = lastOutboundAt;
  if (latestVisibleMessage?.sender) detection.lastSender = latestVisibleMessage.sender;
  return { ok: true, detection };
}
