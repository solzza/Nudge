import { afterEach, vi } from 'vitest';
import {
  chooseMessagingTab,
  notifyLinkedInTabsStateChanged,
  reuseOrOpenLinkedInConversation,
} from '../src/background/linkedinTabs';
import {
  LINKEDIN_MESSAGING_PROBE,
  NUDGE_OPEN_LINKEDIN_CONVERSATION,
} from '../src/shared/constants';

const target = {
  linkedinConversationKey: 'saved-thread',
  linkedinConversationUrl: 'https://www.linkedin.com/messaging/thread/saved-thread/',
  linkedinProfileUrl: 'https://www.linkedin.com/in/saved-person/',
  name: 'Saved Person',
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('reusing LinkedIn Messaging tabs', () => {
  it('prefers the active tab and then a tab in the current window', () => {
    const candidates = [
      { tabId: 1, windowId: 10, active: false },
      { tabId: 2, windowId: 20, active: true },
      { tabId: 3, windowId: 10, active: false },
    ];
    expect(chooseMessagingTab(candidates, 2, 20)?.tabId).toBe(2);
    expect(chooseMessagingTab(candidates, undefined, 10)?.tabId).toBe(1);
  });

  it('opens a loaded conversation row without navigating or creating another tab', async () => {
    const tabs = [
      { id: 1, windowId: 4, active: true },
      { id: 2, windowId: 4, active: false },
    ];
    const query = vi
      .fn()
      .mockResolvedValueOnce(tabs)
      .mockResolvedValueOnce([{ id: 1, windowId: 4, active: true }]);
    const sendMessage = vi.fn(async (tabId: number, message: { type: string }) => {
      if (tabId === 2 && message.type === LINKEDIN_MESSAGING_PROBE) {
        return {
          isMessaging: true,
          currentUrl: 'https://www.linkedin.com/messaging/thread/old-thread/',
        };
      }
      if (tabId === 2 && message.type === NUDGE_OPEN_LINKEDIN_CONVERSATION) {
        return { opened: true };
      }
      throw new Error('No Nudge content script');
    });
    const update = vi.fn().mockResolvedValue(undefined);
    const create = vi.fn().mockResolvedValue(undefined);
    const updateWindow = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('chrome', {
      tabs: { query, sendMessage, update, create },
      windows: { update: updateWindow },
    });

    await reuseOrOpenLinkedInConversation(target);

    expect(update).toHaveBeenCalledWith(2, { active: true });
    expect(update).not.toHaveBeenCalledWith(2, expect.objectContaining({ url: expect.anything() }));
    expect(sendMessage).toHaveBeenCalledWith(
      2,
      {
        type: NUDGE_OPEN_LINKEDIN_CONVERSATION,
        target,
      },
      { frameId: 0 },
    );
    expect(updateWindow).toHaveBeenCalledWith(4, { focused: true });
    expect(create).not.toHaveBeenCalled();
  });

  it('falls back to same-tab URL navigation when the conversation row is not loaded', async () => {
    const query = vi
      .fn()
      .mockResolvedValueOnce([{ id: 2, windowId: 4, active: false }])
      .mockResolvedValueOnce([{ id: 1, windowId: 4, active: true }]);
    const sendMessage = vi.fn(async (_tabId: number, message: { type: string }) =>
      message.type === LINKEDIN_MESSAGING_PROBE
        ? {
            isMessaging: true,
            currentUrl: 'https://www.linkedin.com/messaging/thread/old-thread/',
          }
        : { opened: false },
    );
    const update = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('chrome', {
      tabs: { query, sendMessage, update, create: vi.fn() },
      windows: { update: vi.fn() },
    });

    await reuseOrOpenLinkedInConversation(target);

    expect(update).toHaveBeenNthCalledWith(1, 2, { active: true });
    expect(update).toHaveBeenNthCalledWith(2, 2, {
      active: true,
      url: target.linkedinConversationUrl,
    });
  });

  it('opens a new tab only when no existing Messaging tab responds', async () => {
    const create = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('chrome', {
      tabs: {
        query: vi.fn().mockResolvedValue([]),
        sendMessage: vi.fn(),
        update: vi.fn(),
        create,
      },
      windows: { update: vi.fn() },
    });

    await reuseOrOpenLinkedInConversation(target);
    expect(create).toHaveBeenCalledWith({ url: target.linkedinConversationUrl });
  });

  it('notifies injected LinkedIn tabs after saved contacts change', async () => {
    const sendMessage = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('No content script'));
    vi.stubGlobal('chrome', {
      tabs: {
        query: vi.fn().mockResolvedValue([{ id: 3 }, { id: 7 }, {}]),
        sendMessage,
      },
    });

    await expect(notifyLinkedInTabsStateChanged()).resolves.toBeUndefined();
    expect(sendMessage).toHaveBeenCalledTimes(2);
    expect(sendMessage).toHaveBeenCalledWith(3, { type: 'NUDGE_CONTACTS_CHANGED' });
    expect(sendMessage).toHaveBeenCalledWith(7, { type: 'NUDGE_CONTACTS_CHANGED' });
  });
});
