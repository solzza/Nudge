import { useCallback, useEffect, useState } from 'react';
import { SELECTED_CONTACT_KEY, STORAGE_KEY } from '../shared/constants';
import { DEFAULT_FOLLOW_UP_PRESET_DAYS } from '../shared/followUpPresets';
import { sendCommand } from '../shared/messages';
import type { StorageState } from '../shared/types';

const EMPTY_STATE: StorageState = {
  schemaVersion: 1,
  contacts: {},
  tags: {},
  followUpPresets: [...DEFAULT_FOLLOW_UP_PRESET_DAYS],
  customStatuses: {},
  statusLabelOverrides: {},
  statusOrder: [],
  hiddenStatusIds: [],
  tabFilters: {},
};
const IS_DEMO = import.meta.env.DEV && new URLSearchParams(window.location.search).has('demo');

export function useNudgeState() {
  const [state, setState] = useState<StorageState>(EMPTY_STATE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();

  const reload = useCallback(async () => {
    if (IS_DEMO) return;
    try {
      const next = await sendCommand<StorageState>({ type: 'GET_STATE' });
      setState(next);
      setError(undefined);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load Nudge data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (IS_DEMO) {
      let active = true;
      void import('./demo').then(({ DEMO_STATE }) => {
        if (!active) return;
        setState(DEMO_STATE);
        setLoading(false);
      });
      return () => {
        active = false;
      };
    }
    void reload();
    const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && changes[STORAGE_KEY]) void reload();
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, [reload]);

  return { state, loading, error, reload };
}

export function useSelectedContact() {
  const [selectedContactId, setSelectedContactId] = useState<string>();

  useEffect(() => {
    if (IS_DEMO) return;
    void chrome.storage.session.get(SELECTED_CONTACT_KEY).then((values) => {
      setSelectedContactId(values[SELECTED_CONTACT_KEY] as string | undefined);
    });
    const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'session' && changes[SELECTED_CONTACT_KEY]) {
        setSelectedContactId(changes[SELECTED_CONTACT_KEY].newValue as string | undefined);
      }
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, []);

  const selectContact = useCallback(async (contactId?: string) => {
    setSelectedContactId(contactId);
    if (IS_DEMO) return;
    await sendCommand({ type: 'SELECT_CONTACT', contactId });
  }, []);

  return { selectedContactId, selectContact };
}
