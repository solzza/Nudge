import { conversationKeyFromUrl, normalizeLinkedInUrl, normalizeText } from '../shared/identity';
import { cleanContactName } from '../shared/professional';
import type { Contact, LinkedInConversationTarget } from '../shared/types';

const BADGE_CLASS = 'nudge-saved-conversation-badge';
const POSITIONED_ATTRIBUTE = 'data-nudge-badge-positioned';
const PREVIOUS_POSITION_ATTRIBUTE = 'data-nudge-previous-position';

const LIST_CONTAINER_SELECTORS = [
  '.msg-conversations-container__conversations-list',
  '.msg-conversations-container__conversations-list-container',
  '[data-view-name="conversation-list"]',
  '[aria-label*="conversation" i][role="list"]',
] as const;

const LIST_ITEM_SELECTORS = [
  'li.msg-conversation-listitem',
  '.msg-conversation-listitem',
  '.msg-conversation-card',
  '.msg-conversations-container__convo-item',
  '[data-view-name="conversation-list-item"]',
  '[data-view-name*="conversation-list-item"]',
  '[role="listitem"]',
] as const;

const IDENTITY_ATTRIBUTES = [
  'data-conversation-urn',
  'data-thread-urn',
  'data-conversation-id',
  'data-urn',
] as const;

const PARTICIPANT_NAME_SELECTORS = [
  '.msg-conversation-listitem__participant-names',
  '.msg-conversation-card__participant-names',
  '[data-view-name="conversation-list-item-name"]',
  '[data-anonymize="person-name"]',
  '[class*="participant-name"]',
  'h3',
  'h4',
] as const;

function uniqueElements(elements: Element[]): HTMLElement[] {
  return [...new Set(elements)].filter((element): element is HTMLElement =>
    Boolean(element instanceof HTMLElement),
  );
}

export function findConversationListItems(document: Document): HTMLElement[] {
  const containers = LIST_CONTAINER_SELECTORS.flatMap((selector) => [
    ...document.querySelectorAll(selector),
  ]);
  const roots: ParentNode[] = containers.length > 0 ? containers : [document];
  const explicitItems = roots.flatMap((root) =>
    LIST_ITEM_SELECTORS.flatMap((selector) => [...root.querySelectorAll(selector)]),
  );
  const linkedItems = roots.flatMap((root) =>
    [
      ...root.querySelectorAll(
        'a[href*="/messaging/thread"], a.msg-conversations-container__convo-item-link',
      ),
    ].flatMap((link) => {
      const item =
        link.closest(LIST_ITEM_SELECTORS.join(',')) ?? link.closest('li, [role="listitem"]');
      return item ? [item] : [];
    }),
  );
  return uniqueElements([...explicitItems, ...linkedItems]);
}

function decoded(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function identifierContainsKey(identifier: string, key: string): boolean {
  const value = decoded(identifier);
  return (
    value === key ||
    value.endsWith(`:${key}`) ||
    value.includes(`:${key}:`) ||
    value.includes(`(${key},`) ||
    value.includes(`,${key})`)
  );
}

function rowMatchesSavedContact(
  item: HTMLElement,
  conversationKeys: Set<string>,
  profileUrls: Set<string>,
  uniqueContactNames: Set<string>,
  currentConversationKey?: string,
): boolean {
  for (const link of item.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    const key = conversationKeyFromUrl(link.href);
    if (key && conversationKeys.has(key)) return true;
    if (link.href.includes('/in/') && profileUrls.has(normalizeLinkedInUrl(link.href))) return true;
  }

  const identityElements = [
    item,
    ...item.querySelectorAll<HTMLElement>(`[${IDENTITY_ATTRIBUTES.join('],[')}]`),
  ];
  for (const element of identityElements) {
    for (const attribute of IDENTITY_ATTRIBUTES) {
      const identifier = element.getAttribute(attribute);
      if (
        identifier &&
        [...conversationKeys].some((key) => identifierContainsKey(identifier, key))
      ) {
        return true;
      }
    }
  }

  const active =
    item.matches('[aria-current="true"], .msg-conversation-listitem--active') ||
    Boolean(item.querySelector('[aria-current="true"]'));
  if (active && currentConversationKey && conversationKeys.has(currentConversationKey)) return true;

  const rawNames = [
    ...PARTICIPANT_NAME_SELECTORS.flatMap((selector) =>
      [...item.querySelectorAll(selector)].map((element) => element.textContent),
    ),
    ...[...item.querySelectorAll<HTMLImageElement>('img[alt]')].map((image) => image.alt),
    ...[...item.querySelectorAll<HTMLElement>('[aria-label]')].map((element) =>
      element.getAttribute('aria-label'),
    ),
  ];
  return rawNames.some((rawName) => {
    const prepared = rawName
      ?.replace(/^(?:open|view)\s+(?:the\s+)?conversation\s+with\s+/i, '')
      .replace(/^öppna\s+konversationen\s+med\s+/i, '')
      .replace(/^profile\s+(?:photo|picture)\s+of\s+/i, '')
      .replace(/^profilbild\s+(?:på|av)\s+/i, '');
    const name = prepared ? cleanContactName(prepared) : undefined;
    return Boolean(name && uniqueContactNames.has(normalizeText(name)));
  });
}

function badgeSurface(item: HTMLElement): HTMLElement {
  return (
    item.querySelector<HTMLElement>(
      'a.msg-conversations-container__convo-item-link, a.msg-conversation-listitem__link, a[href*="/messaging/thread"]',
    ) ?? item
  );
}

export function findConversationListItemForContact(
  document: Document,
  contact: LinkedInConversationTarget,
): HTMLElement | undefined {
  const name = cleanContactName(contact.name);
  return findConversationListItems(document).find((item) =>
    rowMatchesSavedContact(
      item,
      new Set([contact.linkedinConversationKey]),
      new Set(contact.linkedinProfileUrl ? [normalizeLinkedInUrl(contact.linkedinProfileUrl)] : []),
      new Set(name ? [normalizeText(name)] : []),
      conversationKeyFromUrl(document.location.href),
    ),
  );
}

export function openConversationFromList(
  document: Document,
  contact: LinkedInConversationTarget,
): boolean {
  const item = findConversationListItemForContact(document, contact);
  if (!item) return false;
  const explicitLink =
    item.querySelector<HTMLElement>(
      'a.msg-conversations-container__convo-item-link, a.msg-conversation-listitem__link, a[href*="/messaging/thread"]',
    ) ?? undefined;
  const normalizedName = normalizeText(cleanContactName(contact.name) ?? contact.name);
  const participant = PARTICIPANT_NAME_SELECTORS.flatMap((selector) => [
    ...item.querySelectorAll<HTMLElement>(selector),
  ]).find((element) => {
    const name = cleanContactName(element.textContent ?? '');
    return Boolean(name && normalizeText(name) === normalizedName);
  });
  const participantControl = participant?.closest<HTMLElement>(
    'a, button, [role="button"], [tabindex="0"]',
  );
  const fallbackControl = [
    ...item.querySelectorAll<HTMLElement>('[role="button"], [tabindex="0"]'),
  ].find((element) => !/more|menu|option|archive|select/i.test(element.ariaLabel ?? ''));
  const clickable = explicitLink ?? participantControl ?? participant ?? fallbackControl ?? item;
  clickable.scrollIntoView?.({ block: 'nearest' });
  (clickable.closest<HTMLElement>('a, button, [role="button"], [tabindex]') ?? clickable).focus?.({
    preventScroll: true,
  });
  const view = clickable.ownerDocument.defaultView;
  if (view) {
    const eventOptions = { bubbles: true, cancelable: true, composed: true };
    clickable.dispatchEvent(new view.MouseEvent('mousedown', eventOptions));
    clickable.dispatchEvent(new view.MouseEvent('mouseup', eventOptions));
  }
  clickable.click();
  return true;
}

export function conversationIsSelected(
  document: Document,
  contact: LinkedInConversationTarget,
): boolean {
  if (
    conversationKeyFromUrl(document.location.href) ===
    conversationKeyFromUrl(contact.linkedinConversationUrl)
  ) {
    return true;
  }
  const item = findConversationListItemForContact(document, contact);
  return Boolean(
    item?.matches(
      '[aria-current="true"], [aria-selected="true"], .msg-conversation-listitem--active, .msg-conversation-listitem--is-active, .msg-conversation-card--active, .msg-conversations-container__convo-item--active',
    ) ||
    item?.querySelector(
      '[aria-current="true"], [aria-selected="true"], .msg-conversation-listitem--active, .msg-conversation-listitem--is-active, .msg-conversation-card--active, .msg-conversations-container__convo-item--active',
    ),
  );
}

function createBadge(document: Document, logoUrl: string): HTMLElement {
  const badge = document.createElement('span');
  badge.className = BADGE_CLASS;
  badge.setAttribute('aria-hidden', 'true');
  Object.assign(badge.style, {
    position: 'absolute',
    right: '6px',
    bottom: '5px',
    zIndex: '3',
    display: 'grid',
    width: '14px',
    height: '14px',
    placeItems: 'center',
    overflow: 'hidden',
    border: '1px solid rgba(255, 255, 255, 0.9)',
    borderRadius: '4px',
    background: '#07152d',
    boxShadow: '0 1px 3px rgba(7, 21, 45, 0.28)',
    pointerEvents: 'none',
  });
  const image = document.createElement('img');
  image.src = logoUrl;
  image.alt = '';
  Object.assign(image.style, {
    display: 'block',
    width: '12px',
    height: '12px',
    borderRadius: '3px',
  });
  badge.append(image);
  return badge;
}

function preparePositioning(item: HTMLElement): void {
  const view = item.ownerDocument.defaultView;
  if (!view || view.getComputedStyle(item).position !== 'static') return;
  item.setAttribute(PREVIOUS_POSITION_ATTRIBUTE, item.style.position);
  item.setAttribute(POSITIONED_ATTRIBUTE, 'true');
  item.style.position = 'relative';
}

function removeBadge(item: HTMLElement): void {
  item.querySelector(`:scope > .${BADGE_CLASS}`)?.remove();
  if (item.getAttribute(POSITIONED_ATTRIBUTE) !== 'true') return;
  const previousPosition = item.getAttribute(PREVIOUS_POSITION_ATTRIBUTE) ?? '';
  if (previousPosition) item.style.position = previousPosition;
  else item.style.removeProperty('position');
  item.removeAttribute(POSITIONED_ATTRIBUTE);
  item.removeAttribute(PREVIOUS_POSITION_ATTRIBUTE);
}

export function clearConversationBadges(document: Document): void {
  // Remove the old detached overlay as well when upgrading a live unpacked build.
  document.getElementById('nudge-conversation-badge-layer')?.remove();
  for (const badge of document.querySelectorAll<HTMLElement>(`.${BADGE_CLASS}`)) {
    const item = badge.parentElement;
    if (item) removeBadge(item);
    else badge.remove();
  }
}

export function syncConversationBadges(
  document: Document,
  contacts: Contact[],
  logoUrl: string,
): void {
  const conversationKeys = new Set(contacts.map((contact) => contact.linkedinConversationKey));
  const profileUrls = new Set(
    contacts
      .map((contact) => contact.linkedinProfileUrl)
      .filter((url): url is string => Boolean(url))
      .map(normalizeLinkedInUrl),
  );
  const nameCounts = new Map<string, number>();
  for (const contact of contacts) {
    const name = cleanContactName(contact.name);
    if (!name) continue;
    const normalizedName = normalizeText(name);
    nameCounts.set(normalizedName, (nameCounts.get(normalizedName) ?? 0) + 1);
  }
  const uniqueContactNames = new Set(
    [...nameCounts].flatMap(([name, count]) => (count === 1 ? [name] : [])),
  );
  const currentConversationKey = conversationKeyFromUrl(document.location.href);

  // Clean up the previous overlay implementation if this build is reloaded in-place.
  document.getElementById('nudge-conversation-badge-layer')?.remove();

  for (const item of findConversationListItems(document)) {
    const saved = rowMatchesSavedContact(
      item,
      conversationKeys,
      profileUrls,
      uniqueContactNames,
      currentConversationKey,
    );
    const surface = badgeSurface(item);
    const badge = surface.querySelector<HTMLElement>(`:scope > .${BADGE_CLASS}`);
    if (!saved) {
      if (badge) removeBadge(surface);
      continue;
    }

    if (badge) {
      const image = badge.querySelector<HTMLImageElement>('img');
      if (image && image.src !== logoUrl) image.src = logoUrl;
      continue;
    }

    preparePositioning(surface);
    surface.append(createBadge(document, logoUrl));
  }
}
