import { conversationKeyFromUrl } from '../shared/identity';
import {
  LINKEDIN_MESSAGING_PROBE,
  NUDGE_CONTACTS_CHANGED,
  NUDGE_OPEN_LINKEDIN_CONVERSATION,
} from '../shared/constants';
import type { LinkedInConversationTarget } from '../shared/types';

type MessagingProbeResponse = {
  isMessaging: boolean;
  currentUrl?: string;
};

export type MessagingTabCandidate = {
  tabId: number;
  windowId?: number;
  active: boolean;
  currentUrl?: string;
};

function isLinkedInMessagingUrl(value: string): boolean {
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

export function chooseMessagingTab(
  candidates: MessagingTabCandidate[],
  activeTabId?: number,
  currentWindowId?: number,
): MessagingTabCandidate | undefined {
  return [...candidates].sort((a, b) => {
    const score = (candidate: MessagingTabCandidate) =>
      (candidate.tabId === activeTabId ? 100 : 0) +
      (candidate.windowId === currentWindowId ? 10 : 0) +
      (candidate.active ? 1 : 0);
    return score(b) - score(a);
  })[0];
}

async function probeMessagingTab(tab: chrome.tabs.Tab): Promise<MessagingTabCandidate | undefined> {
  if (tab.id === undefined) return undefined;
  try {
    const response = (await chrome.tabs.sendMessage(tab.id, {
      type: LINKEDIN_MESSAGING_PROBE,
    })) as MessagingProbeResponse | undefined;
    if (!response?.isMessaging) return undefined;
    return {
      tabId: tab.id,
      windowId: tab.windowId,
      active: tab.active,
      currentUrl: response.currentUrl,
    };
  } catch {
    return undefined;
  }
}

async function openConversationInPage(
  tabId: number,
  target: LinkedInConversationTarget,
): Promise<boolean> {
  try {
    const response = (await chrome.tabs.sendMessage(
      tabId,
      {
        type: NUDGE_OPEN_LINKEDIN_CONVERSATION,
        target,
      },
      { frameId: 0 },
    )) as { opened?: boolean } | undefined;
    return response?.opened === true;
  } catch {
    return false;
  }
}

export async function reuseOrOpenLinkedInConversation(
  target: LinkedInConversationTarget,
): Promise<void> {
  const url = target.linkedinConversationUrl;
  if (!isLinkedInMessagingUrl(url)) throw new Error('This contact has an invalid LinkedIn URL.');

  const [tabs, activeTabs] = await Promise.all([
    chrome.tabs.query({}),
    chrome.tabs.query({ active: true, currentWindow: true }),
  ]);
  const activeTab = activeTabs[0];
  const candidates = (await Promise.all(tabs.map(probeMessagingTab))).filter(
    (candidate): candidate is MessagingTabCandidate => Boolean(candidate),
  );
  const selected = chooseMessagingTab(candidates, activeTab?.id, activeTab?.windowId);

  if (!selected) {
    await chrome.tabs.create({ url });
    return;
  }

  const alreadyOpen =
    selected.currentUrl &&
    conversationKeyFromUrl(selected.currentUrl) === conversationKeyFromUrl(url);
  await chrome.tabs.update(selected.tabId, { active: true });
  if (selected.windowId !== undefined) {
    await chrome.windows.update(selected.windowId, { focused: true });
  }
  if (alreadyOpen || (await openConversationInPage(selected.tabId, target))) return;
  await chrome.tabs.update(selected.tabId, { active: true, url });
}

export async function notifyLinkedInTabsStateChanged(): Promise<void> {
  const tabs = await chrome.tabs.query({});
  await Promise.allSettled(
    tabs.flatMap((tab) =>
      tab.id === undefined
        ? []
        : [chrome.tabs.sendMessage(tab.id, { type: NUDGE_CONTACTS_CHANGED })],
    ),
  );
}
