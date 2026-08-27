import { createRoot, type Root } from 'react-dom/client';
import {
  LINKEDIN_MESSAGING_PROBE,
  NUDGE_CONTACTS_CHANGED,
  NUDGE_OPEN_LINKEDIN_CONVERSATION,
  STORAGE_KEY,
} from '../shared/constants';
import { sendCommand } from '../shared/messages';
import type { Contact, LinkedInConversationTarget, StorageState } from '../shared/types';
import { ChatButton } from './ChatButton';
import {
  clearConversationBadges,
  conversationIsSelected,
  openConversationFromList,
  syncConversationBadges,
} from './conversationBadges';
import {
  findLinkedInEmojiButton,
  isLinkedInMessagingUrl,
  parseLinkedInConversation,
} from './parser';
import { detachNudgePlacement, placeNudgeNextToEmoji } from './placement';
import { createUrlChangeDetector } from './navigation';
import { CONTENT_LOGO_URL } from './logo';
import { resolveLinkedInPageUrl } from './pageUrl';
import styles from './styles.css?inline';

const HOST_ID = 'nudge-extension-host';
const DEBOUNCE_MS = 250;
const MESSAGING_RETRY_MS = 900;
const ROUTE_CHECK_MS = 400;
const RECOVERY_SCAN_MS = 1200;
const LINKEDIN_SETTLE_MS = 700;
const CONTENT_SCRIPT_MARKER = '__nudgeContentScriptStarted';

let reactRoot: Root | undefined;
let host: HTMLElement | undefined;
let lastRenderKey = '';
let timer: number | undefined;
let scrollScanTimer: number | undefined;
let positionFrame: number | undefined;
let savedContacts: Contact[] | undefined;
let scanAllowedAt = 0;
let currentEmojiButton: HTMLElement | undefined;

function currentLinkedInPageUrl(): string {
  let topUrl: string | undefined;
  try {
    if (window.top && window.top !== window) topUrl = window.top.location.href;
  } catch {
    // LinkedIn currently uses same-origin preload frames, but fail closed if that changes.
  }
  return resolveLinkedInPageUrl(window.location.href, topUrl);
}

function accessibleLinkedInDocuments(): Document[] {
  const pending: Window[] = [window];
  const visited = new Set<Window>();
  const documents: Document[] = [];
  while (pending.length > 0) {
    const current = pending.shift();
    if (!current || visited.has(current)) continue;
    visited.add(current);
    try {
      documents.push(current.document);
      for (let index = 0; index < current.frames.length; index += 1) {
        const frame = current.frames[index];
        if (frame) pending.push(frame);
      }
    } catch {
      // Ignore cross-origin frames; LinkedIn's Messaging preload is same-origin.
    }
  }
  return documents;
}

async function openConversationInAccessibleList(
  target: LinkedInConversationTarget,
): Promise<boolean> {
  const source = accessibleLinkedInDocuments().find((document) =>
    openConversationFromList(document, target),
  );
  if (!source) return false;

  const deadline = Date.now() + 1200;
  while (Date.now() < deadline) {
    if (
      accessibleLinkedInDocuments().some((document) => conversationIsSelected(document, target))
    ) {
      return true;
    }
    await new Promise((resolve) => window.setTimeout(resolve, 75));
  }
  return false;
}

function ensureRoot(emojiButton: HTMLElement): Root {
  if (host?.shadowRoot && reactRoot) {
    placeNudgeNextToEmoji(host, emojiButton);
    return reactRoot;
  }

  const existing = document.getElementById(HOST_ID);
  if (existing?.shadowRoot) {
    host = existing;
    if (!reactRoot) {
      const mount = existing.shadowRoot.querySelector('#nudge-root');
      if (mount) reactRoot = createRoot(mount);
    }
    if (reactRoot) {
      placeNudgeNextToEmoji(existing, emojiButton);
      return reactRoot;
    }
  }

  host = document.createElement('span');
  host.id = HOST_ID;
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = styles;
  const mount = document.createElement('div');
  mount.id = 'nudge-root';
  shadow.append(style, mount);
  placeNudgeNextToEmoji(host, emojiButton);
  reactRoot = createRoot(mount);
  return reactRoot;
}

function unmount(): void {
  reactRoot?.unmount();
  if (host) detachNudgePlacement(host);
  reactRoot = undefined;
  host = undefined;
  lastRenderKey = '';
}

function scan(): void {
  const remainingSettleTime = scanAllowedAt - Date.now();
  if (remainingSettleTime > 0) {
    scheduleScan(remainingSettleTime);
    return;
  }
  const currentUrl = currentLinkedInPageUrl();
  if (!isLinkedInMessagingUrl(currentUrl)) {
    clearConversationBadges(document);
    unmount();
    return;
  }
  if (savedContacts) syncConversationBadges(document, savedContacts, CONTENT_LOGO_URL);
  const result = parseLinkedInConversation(document, currentUrl);
  const emojiButton = findLinkedInEmojiButton(document, currentUrl);
  if (!result.ok || !emojiButton) {
    unmount();
    scheduleScan(MESSAGING_RETRY_MS);
    return;
  }

  const root = ensureRoot(emojiButton);
  currentEmojiButton = emojiButton;
  const key = JSON.stringify(result.detection);
  if (key === lastRenderKey) return;
  lastRenderKey = key;
  root.render(
    <ChatButton key={result.detection.linkedinConversationKey} detection={result.detection} />,
  );
}

async function refreshSavedContacts(): Promise<void> {
  try {
    const state = await sendCommand<StorageState>({ type: 'GET_STATE' });
    savedContacts = Object.values(state.contacts);
    scheduleScan(0);
  } catch {
    // Keep the last successfully loaded set if the extension is being reloaded.
  }
}

function scheduleScan(delay = DEBOUNCE_MS): void {
  if (timer !== undefined) window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    timer = undefined;
    scan();
  }, delay);
}

function deferForLinkedInRender(): void {
  scanAllowedAt = Date.now() + LINKEDIN_SETTLE_MS;
  scheduleScan(LINKEDIN_SETTLE_MS);
}

function scheduleChatButtonPosition(): void {
  if (positionFrame !== undefined) return;
  positionFrame = window.requestAnimationFrame(() => {
    positionFrame = undefined;
    if (host?.isConnected && currentEmojiButton?.isConnected) {
      placeNudgeNextToEmoji(host, currentEmojiButton);
    }
  });
}

function scheduleScrollScan(): void {
  if (scrollScanTimer !== undefined) return;
  scrollScanTimer = window.setTimeout(() => {
    scrollScanTimer = undefined;
    scan();
  }, 100);
}

type ContentScriptController = {
  stop: () => void;
  wake: () => void;
};

function startContentScript(): ContentScriptController {
  const detectSpaNavigation = createUrlChangeDetector(currentLinkedInPageUrl, restartContentScript);

  const observer = new MutationObserver(() => scheduleScan());
  observer.observe(document.documentElement, { childList: true, subtree: true });
  const routeInterval = window.setInterval(detectSpaNavigation, ROUTE_CHECK_MS);
  const recoveryInterval = window.setInterval(() => {
    if (isLinkedInMessagingUrl(currentLinkedInPageUrl())) scan();
  }, RECOVERY_SCAN_MS);
  const handleVisibilityChange = () => {
    if (!document.hidden) {
      void refreshSavedContacts();
      scheduleScan(0);
    }
  };
  const handleViewportChange = () => {
    scheduleChatButtonPosition();
    scheduleScrollScan();
  };
  const handleStorageChange = (
    changes: Record<string, chrome.storage.StorageChange>,
    areaName: string,
  ) => {
    if (areaName === 'local' && changes[STORAGE_KEY]) void refreshSavedContacts();
  };
  const handleRuntimeMessage = (
    message: { type?: string; target?: LinkedInConversationTarget },
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response?: unknown) => void,
  ) => {
    if (message.type === NUDGE_CONTACTS_CHANGED) {
      void refreshSavedContacts();
      return false;
    }
    if (message.type === NUDGE_OPEN_LINKEDIN_CONVERSATION) {
      if (window.top !== window || !message.target) return false;
      void openConversationInAccessibleList(message.target).then((opened) =>
        sendResponse({ opened }),
      );
      return true;
    }
    if (message.type !== LINKEDIN_MESSAGING_PROBE) return false;
    // Treat an external probe as an explicit wake-up after LinkedIn rerenders.
    deferForLinkedInRender();
    void refreshSavedContacts();
    sendResponse({
      isMessaging: isLinkedInMessagingUrl(currentLinkedInPageUrl()),
      currentUrl: currentLinkedInPageUrl(),
    });
    return false;
  };

  window.addEventListener('popstate', detectSpaNavigation);
  window.addEventListener('hashchange', detectSpaNavigation);
  window.addEventListener('resize', handleViewportChange);
  document.addEventListener('scroll', handleViewportChange, true);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  chrome.storage.onChanged.addListener(handleStorageChange);
  chrome.runtime.onMessage.addListener(handleRuntimeMessage);

  if (isLinkedInMessagingUrl(currentLinkedInPageUrl())) deferForLinkedInRender();
  void refreshSavedContacts();

  return {
    wake: () => {
      deferForLinkedInRender();
      void refreshSavedContacts();
    },
    stop: () => {
      observer.disconnect();
      window.clearInterval(routeInterval);
      window.clearInterval(recoveryInterval);
      if (timer !== undefined) window.clearTimeout(timer);
      if (scrollScanTimer !== undefined) window.clearTimeout(scrollScanTimer);
      if (positionFrame !== undefined) window.cancelAnimationFrame(positionFrame);
      window.removeEventListener('popstate', detectSpaNavigation);
      window.removeEventListener('hashchange', detectSpaNavigation);
      window.removeEventListener('resize', handleViewportChange);
      document.removeEventListener('scroll', handleViewportChange, true);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      chrome.storage.onChanged.removeListener(handleStorageChange);
      chrome.runtime.onMessage.removeListener(handleRuntimeMessage);
      unmount();
    },
  };
}

const contentScriptWindow = window as typeof window & Record<string, unknown>;

function restartContentScript(): void {
  const currentController = contentScriptWindow[CONTENT_SCRIPT_MARKER] as
    ContentScriptController | undefined;
  currentController?.stop();
  scanAllowedAt = 0;
  contentScriptWindow[CONTENT_SCRIPT_MARKER] = startContentScript();
}

const existingController = contentScriptWindow[CONTENT_SCRIPT_MARKER] as
  ContentScriptController | undefined;
if (existingController && typeof existingController.wake === 'function') {
  existingController.wake();
} else {
  contentScriptWindow[CONTENT_SCRIPT_MARKER] = startContentScript();
}
