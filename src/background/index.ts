import { BADGE_ALARM, SELECTED_CONTACT_KEY, STORAGE_KEY } from '../shared/constants';
import { nextLocalMidnight } from '../shared/dates';
import type { Command, CommandData, CommandResponse } from '../shared/messages';
import { countToday } from '../shared/query';
import {
  createEmptyState,
  createCustomStatus,
  createTag,
  deleteContact,
  deleteCustomStatus,
  deleteTag,
  patchContact,
  renameStatus,
  updateFollowUpPresets,
  updateStatusNavigation,
  updateTabFilters,
  upsertFromDetection,
} from './repository';
import { readState, writeState } from './storage';
import { notifyLinkedInTabsStateChanged, reuseOrOpenLinkedInConversation } from './linkedinTabs';
import { restoreStateFromBackup } from './backup';

async function refreshBadge(): Promise<void> {
  const state = await readState();
  const count = countToday(Object.values(state.contacts));
  await chrome.action.setBadgeBackgroundColor({ color: '#ff6a16' });
  await chrome.action.setBadgeText({ text: count > 0 ? String(Math.min(count, 999)) : '' });
  await chrome.action.setTitle({ title: count > 0 ? `${count} Nudges Today` : 'Open Nudge' });
}

async function scheduleBadgeRefresh(): Promise<void> {
  await chrome.alarms.create(BADGE_ALARM, { when: nextLocalMidnight() });
}

function openSidePanel(sender: chrome.runtime.MessageSender): Promise<void> {
  const tabId = sender.tab?.id;
  const windowId = sender.tab?.windowId;
  if (tabId !== undefined) return chrome.sidePanel.open({ tabId });
  if (windowId !== undefined) return chrome.sidePanel.open({ windowId });
  throw new Error('Nudge could not identify the active Chrome window.');
}

async function executeCommand(
  command: Command,
  sender: chrome.runtime.MessageSender,
  immediatePanelOpen?: Promise<void>,
): Promise<CommandData> {
  switch (command.type) {
    case 'GET_STATE':
      return readState();
    case 'GET_STORAGE_USAGE':
      return {
        bytesInUse: await chrome.storage.local.getBytesInUse(STORAGE_KEY),
        quotaBytes: chrome.storage.local.QUOTA_BYTES,
      };
    case 'UPSERT_FROM_DETECTION': {
      const current = await readState();
      const result = upsertFromDetection(
        current,
        command.detection,
        command.persistIfNew,
        command.patch,
      );
      if (result.state !== current) await writeState(result.state);
      return result.contact;
    }
    case 'NUDGE_CONTACT': {
      const openingPanel = immediatePanelOpen ?? openSidePanel(sender);
      const current = await readState();
      const result = upsertFromDetection(current, command.detection, true);
      if (!result.contact) throw new Error('Nudge could not save this contact.');
      if (result.state !== current) await writeState(result.state);
      await chrome.storage.session.set({ [SELECTED_CONTACT_KEY]: result.contact.id });
      await openingPanel;
      return result.contact;
    }
    case 'PATCH_CONTACT': {
      const current = await readState();
      const result = patchContact(current, command.contactId, command.patch);
      await writeState(result.state);
      return result.contact;
    }
    case 'DELETE_CONTACT': {
      const current = await readState();
      const next = deleteContact(current, command.contactId);
      if (next !== current) await writeState(next);
      const selected = await chrome.storage.session.get(SELECTED_CONTACT_KEY);
      if (selected[SELECTED_CONTACT_KEY] === command.contactId) {
        await chrome.storage.session.remove(SELECTED_CONTACT_KEY);
      }
      return undefined;
    }
    case 'CREATE_TAG': {
      const current = await readState();
      const result = createTag(current, command.name);
      if (result.state !== current) await writeState(result.state);
      return result.tag;
    }
    case 'DELETE_TAG': {
      const current = await readState();
      const next = deleteTag(current, command.tagId);
      if (next !== current) await writeState(next);
      return undefined;
    }
    case 'CREATE_STATUS': {
      const current = await readState();
      const result = createCustomStatus(current, command.name);
      if (result.state !== current) await writeState(result.state);
      return result.status;
    }
    case 'RENAME_STATUS': {
      const current = await readState();
      const next = renameStatus(current, command.statusId, command.name);
      await writeState(next);
      return undefined;
    }
    case 'DELETE_STATUS': {
      const current = await readState();
      const next = deleteCustomStatus(current, command.statusId);
      if (next !== current) await writeState(next);
      return undefined;
    }
    case 'SET_STATUS_NAVIGATION': {
      const current = await readState();
      const next = updateStatusNavigation(current, command.statusOrder, command.hiddenStatusIds);
      await writeState(next);
      return undefined;
    }
    case 'SET_TAB_FILTERS': {
      const current = await readState();
      await writeState(updateTabFilters(current, command.tabId, command.filters));
      return undefined;
    }
    case 'SET_FOLLOW_UP_PRESETS': {
      const current = await readState();
      await writeState(updateFollowUpPresets(current, command.days));
      return undefined;
    }
    case 'OPEN_LINKEDIN_CONVERSATION': {
      const current = await readState();
      const contact = current.contacts[command.contactId];
      if (!contact) throw new Error('Contact not found.');
      await reuseOrOpenLinkedInConversation(contact);
      return undefined;
    }
    case 'IMPORT_BACKUP': {
      const next = restoreStateFromBackup(command.backup);
      const bytes = new TextEncoder().encode(JSON.stringify(next)).byteLength + STORAGE_KEY.length;
      if (bytes > chrome.storage.local.QUOTA_BYTES) {
        throw new Error('This backup is larger than the available local storage quota.');
      }
      await writeState(next);
      await chrome.storage.session.remove(SELECTED_CONTACT_KEY);
      await refreshBadge();
      return next;
    }
    case 'RESET_STATUS_PREFERENCES': {
      const current = await readState();
      await writeState({
        ...current,
        statusLabelOverrides: {},
        statusOrder: [],
        hiddenStatusIds: [],
        tabFilters: {},
      });
      return undefined;
    }
    case 'CLEAR_ALL_DATA':
      await writeState(createEmptyState());
      await chrome.storage.session.remove(SELECTED_CONTACT_KEY);
      await refreshBadge();
      return undefined;
    case 'SELECT_CONTACT':
      if (command.contactId) {
        await chrome.storage.session.set({ [SELECTED_CONTACT_KEY]: command.contactId });
      } else {
        await chrome.storage.session.remove(SELECTED_CONTACT_KEY);
      }
      return undefined;
  }
}

let commandQueue: Promise<unknown> = Promise.resolve();

chrome.runtime.onMessage.addListener((message: Command, sender, sendResponse) => {
  // sidePanel.open must be invoked directly from the message triggered by the
  // LinkedIn click. Waiting for the serialized storage queue can lose the gesture.
  let immediatePanelOpen: Promise<void> | undefined;
  try {
    if (message.type === 'NUDGE_CONTACT') immediatePanelOpen = openSidePanel(sender);
  } catch (error) {
    sendResponse({
      ok: false,
      error: error instanceof Error ? error.message : 'Could not open Nudge.',
    } satisfies CommandResponse);
    return false;
  }

  commandQueue = commandQueue
    .then(() => executeCommand(message, sender, immediatePanelOpen))
    .then((data) => sendResponse({ ok: true, data } satisfies CommandResponse))
    .catch((error: unknown) => {
      const response: CommandResponse = {
        ok: false,
        error: error instanceof Error ? error.message : 'Unknown Nudge error.',
      };
      sendResponse(response);
    });
  return true;
});

void chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
void chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

chrome.runtime.onInstalled.addListener(() => {
  void refreshBadge();
  void scheduleBadgeRefresh();
});

chrome.runtime.onStartup.addListener(() => {
  void refreshBadge();
  void scheduleBadgeRefresh();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== BADGE_ALARM) return;
  void refreshBadge();
  void scheduleBadgeRefresh();
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes[STORAGE_KEY]) {
    void refreshBadge();
    void notifyLinkedInTabsStateChanged();
  }
});

void refreshBadge();
void scheduleBadgeRefresh();
