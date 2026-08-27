import type {
  Contact,
  ContactFilters,
  ContactPatch,
  CustomStatus,
  DetectedConversation,
  StorageState,
  StorageUsage,
  Tag,
} from './types';

export type Command =
  | { type: 'GET_STATE' }
  | { type: 'GET_STORAGE_USAGE' }
  | {
      type: 'UPSERT_FROM_DETECTION';
      detection: DetectedConversation;
      persistIfNew: boolean;
      patch?: ContactPatch;
    }
  | { type: 'NUDGE_CONTACT'; detection: DetectedConversation }
  | { type: 'PATCH_CONTACT'; contactId: string; patch: ContactPatch }
  | { type: 'DELETE_CONTACT'; contactId: string }
  | { type: 'CREATE_TAG'; name: string }
  | { type: 'DELETE_TAG'; tagId: string }
  | { type: 'CREATE_STATUS'; name: string }
  | { type: 'RENAME_STATUS'; statusId: string; name: string }
  | { type: 'DELETE_STATUS'; statusId: string }
  | { type: 'SET_STATUS_NAVIGATION'; statusOrder: string[]; hiddenStatusIds: string[] }
  | { type: 'SET_TAB_FILTERS'; tabId: string; filters: ContactFilters }
  | { type: 'SET_FOLLOW_UP_PRESETS'; days: number[] }
  | { type: 'OPEN_LINKEDIN_CONVERSATION'; contactId: string }
  | { type: 'IMPORT_BACKUP'; backup: unknown }
  | { type: 'RESET_STATUS_PREFERENCES' }
  | { type: 'CLEAR_ALL_DATA' }
  | { type: 'SELECT_CONTACT'; contactId?: string };

export type CommandData =
  StorageState | StorageUsage | Contact | Tag | CustomStatus | null | undefined;

export type CommandResponse<T extends CommandData = CommandData> =
  { ok: true; data: T } | { ok: false; error: string };

export function sendCommand<T extends CommandData>(command: Command): Promise<T> {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(command, (response: CommandResponse<T> | undefined) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      if (!response) {
        reject(new Error('Nudge did not receive a response from the extension.'));
        return;
      }
      if (!response.ok) {
        reject(new Error(response.error));
        return;
      }
      resolve(response.data);
    });
  });
}
