import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_FOLLOW_UP_PRESET_DAYS, MAX_FOLLOW_UP_PRESETS } from '../shared/followUpPresets';
import { sendCommand } from '../shared/messages';
import type { StorageState, StorageUsage } from '../shared/types';

type SettingsPanelProps = {
  state: StorageState;
  onDataChange: () => Promise<void>;
  onClose: () => void;
};

type Message = { tone: 'success' | 'error'; text: string };

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SettingsPanel({ state, onDataChange, onClose }: SettingsPanelProps) {
  const [usage, setUsage] = useState<StorageUsage>();
  const [message, setMessage] = useState<Message>();
  const [busy, setBusy] = useState(false);
  const [presetInput, setPresetInput] = useState('');
  const importInput = useRef<HTMLInputElement>(null);

  const refreshUsage = useCallback(async () => {
    try {
      setUsage(await sendCommand<StorageUsage>({ type: 'GET_STORAGE_USAGE' }));
    } catch (error) {
      setMessage({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Could not read storage usage.',
      });
    }
  }, []);

  useEffect(() => {
    void refreshUsage();
  }, [refreshUsage]);

  function exportBackup() {
    const backup = {
      format: 'nudge-backup',
      backupVersion: 1,
      exportedAt: new Date().toISOString(),
      state,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nudge-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
    setMessage({ tone: 'success', text: 'Backup exported to Downloads.' });
  }

  async function importBackup(file: File) {
    if (file.size > 12 * 1024 * 1024) {
      setMessage({ tone: 'error', text: 'This file is too large to be a Nudge backup.' });
      return;
    }
    if (
      !window.confirm(
        'Import this backup? It will replace every current contact, tag, status and setting in Nudge.',
      )
    ) {
      return;
    }

    setBusy(true);
    try {
      const backup: unknown = JSON.parse(await file.text());
      await sendCommand<StorageState>({ type: 'IMPORT_BACKUP', backup });
      await onDataChange();
      await refreshUsage();
      setMessage({ tone: 'success', text: 'Backup imported successfully.' });
    } catch (error) {
      setMessage({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Could not import this backup.',
      });
    } finally {
      setBusy(false);
      if (importInput.current) importInput.current.value = '';
    }
  }

  async function resetTabPreferences() {
    if (
      !window.confirm(
        'Reset tab order, hidden tabs, renamed labels and saved tab filters? Contacts and custom statuses stay intact.',
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      await sendCommand({ type: 'RESET_STATUS_PREFERENCES' });
      await onDataChange();
      setMessage({ tone: 'success', text: 'Tab preferences reset.' });
    } catch (error) {
      setMessage({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Could not reset tab preferences.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function saveFollowUpPresets(days: number[]) {
    setBusy(true);
    try {
      await sendCommand({ type: 'SET_FOLLOW_UP_PRESETS', days });
      await onDataChange();
      setPresetInput('');
      setMessage({ tone: 'success', text: 'Follow-up presets updated.' });
    } catch (error) {
      setMessage({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Could not update follow-up presets.',
      });
    } finally {
      setBusy(false);
    }
  }

  function addFollowUpPreset() {
    const days = Number(presetInput);
    if (!Number.isInteger(days) || days <= 0 || days > MAX_FOLLOW_UP_PRESET_DAYS) {
      setMessage({
        tone: 'error',
        text: `Enter a whole number from 1 to ${MAX_FOLLOW_UP_PRESET_DAYS} days.`,
      });
      return;
    }
    if (state.followUpPresets.includes(days)) {
      setMessage({ tone: 'error', text: `+${days}d is already a preset.` });
      return;
    }
    if (state.followUpPresets.length >= MAX_FOLLOW_UP_PRESETS) {
      setMessage({
        tone: 'error',
        text: `You can choose up to ${MAX_FOLLOW_UP_PRESETS} day presets.`,
      });
      return;
    }
    void saveFollowUpPresets([...state.followUpPresets, days]);
  }

  async function clearAllData() {
    const confirmation = window.prompt(
      'This permanently deletes every Nudge contact, note, tag and status. Type DELETE to continue.',
    );
    if (confirmation !== 'DELETE') return;
    setBusy(true);
    try {
      await sendCommand({ type: 'CLEAR_ALL_DATA' });
      await onDataChange();
      await refreshUsage();
      setMessage({ tone: 'success', text: 'All local Nudge data was deleted.' });
    } catch (error) {
      setMessage({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Could not delete Nudge data.',
      });
    } finally {
      setBusy(false);
    }
  }

  const percentage = usage ? Math.min(100, (usage.bytesInUse / usage.quotaBytes) * 100) : 0;
  const warning = percentage >= 70;
  const archivedCount = Object.values(state.contacts).filter(
    (contact) => contact.archivedAt,
  ).length;
  const version =
    typeof chrome !== 'undefined' && chrome.runtime?.getManifest
      ? chrome.runtime.getManifest().version
      : '1.0.0';

  return (
    <aside className="fixed inset-0 z-50 overflow-y-auto bg-[#f5f7fb] px-4 pb-8 pt-4 scrollbar-subtle">
      <div className="sticky top-0 z-10 -mx-4 -mt-4 mb-4 flex items-center justify-between border-b border-[#d8e0ec] bg-[#f5f7fb]/95 px-4 pb-3 pt-4 shadow-sm backdrop-blur">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#637087]">
            Local workspace
          </p>
          <h2 className="text-2xl font-black tracking-tight">Settings</h2>
        </div>
        <button
          className="nudge-focus rounded-full border border-[#d8e0ec] bg-white px-3 py-1.5 text-sm font-bold"
          type="button"
          onClick={onClose}
        >
          Done
        </button>
      </div>

      {message && (
        <p
          className={`mb-3 rounded-xl p-3 text-sm ${message.tone === 'success' ? 'bg-[#e9f5ee] text-[#276341]' : 'bg-[#fff0e5] text-[#9a5400]'}`}
          role="status"
        >
          {message.text}
        </p>
      )}

      <div className="grid gap-4">
        <SettingsGroup title="Storage">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-2xl font-black tracking-tight">
                {usage ? formatBytes(usage.bytesInUse) : 'Reading…'}
              </p>
              <p className="text-xs text-[#637087]">
                {usage ? `of ${formatBytes(usage.quotaBytes)} local storage` : 'Checking quota'}
              </p>
            </div>
            <span className="rounded-full bg-[#eef2f8] px-2 py-1 text-[10px] font-black text-[#52627a]">
              {percentage.toFixed(1)}%
            </span>
          </div>
          <div
            className="mt-3 h-2 overflow-hidden rounded-full bg-[#e5eaf2]"
            role="progressbar"
            aria-label="Nudge storage used"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Number(percentage.toFixed(1))}
          >
            <div
              className={`h-full rounded-full transition-all ${percentage >= 90 ? 'bg-[#c3422a]' : warning ? 'bg-[#f59a0a]' : 'bg-[#2d8a62]'}`}
              style={{ width: `${Math.max(percentage, usage?.bytesInUse ? 1 : 0)}%` }}
            />
          </div>
          {warning && (
            <p className="mt-2 rounded-lg bg-[#fff2c2] p-2 text-xs font-bold text-[#7a4b00]">
              Storage is above 70%. Export a backup and consider reducing archived data.
            </p>
          )}
          <div className="mt-3 grid grid-cols-3 gap-1 text-center">
            <Metric label="Contacts" value={Object.keys(state.contacts).length} />
            <Metric label="Archived" value={archivedCount} />
            <Metric label="Tags" value={Object.keys(state.tags).length} />
          </div>
        </SettingsGroup>

        <SettingsGroup title="Backup">
          <p className="mb-3 text-xs leading-5 text-[#637087]">
            Export everything to a readable JSON file. Importing replaces the current local data.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              className="nudge-focus rounded-lg bg-[#07152d] px-3 py-2 text-xs font-black text-white"
              type="button"
              disabled={busy}
              onClick={exportBackup}
            >
              Export backup
            </button>
            <label className="nudge-focus cursor-pointer rounded-lg border border-[#d8e0ec] bg-white px-3 py-2 text-center text-xs font-black text-[#17365f]">
              Import backup
              <input
                ref={importInput}
                className="sr-only"
                type="file"
                accept="application/json,.json"
                disabled={busy}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void importBackup(file);
                }}
              />
            </label>
          </div>
        </SettingsGroup>

        <SettingsGroup title="Workspace">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-black">Reset tab preferences</p>
              <p className="mt-0.5 text-xs leading-4 text-[#637087]">
                Restore default order, visibility, names and filters. Leads stay untouched.
              </p>
            </div>
            <button
              className="nudge-focus shrink-0 rounded-lg border border-[#d8e0ec] bg-white px-3 py-2 text-xs font-bold"
              type="button"
              disabled={busy}
              onClick={() => void resetTabPreferences()}
            >
              Reset
            </button>
          </div>
        </SettingsGroup>

        <SettingsGroup title="Follow-up presets">
          <p className="mb-2 text-xs leading-5 text-[#637087]">
            Today is always available. Add up to {MAX_FOLLOW_UP_PRESETS} additional day intervals.
          </p>
          <div className="mb-2 flex flex-wrap gap-1.5">
            <span className="rounded-full border border-[#f59a0a] bg-[#fff2c2] px-2.5 py-1 text-[10px] font-black text-[#7a4b00]">
              Today · fixed
            </span>
            {state.followUpPresets.map((days) => (
              <button
                className="nudge-focus rounded-full border border-[#d8e0ec] bg-white px-2.5 py-1 text-[10px] font-black text-[#17365f]"
                type="button"
                key={days}
                aria-label={`Remove +${days} day follow-up preset`}
                title="Remove preset"
                disabled={busy}
                onClick={() =>
                  void saveFollowUpPresets(
                    state.followUpPresets.filter((preset) => preset !== days),
                  )
                }
              >
                +{days}d <span aria-hidden="true">×</span>
              </button>
            ))}
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <input
              className="nudge-focus min-w-0 rounded-lg border border-[#d8e0ec] bg-white px-3 py-2 text-xs"
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_FOLLOW_UP_PRESET_DAYS}
              aria-label="Follow-up preset days"
              placeholder="Number of days"
              value={presetInput}
              onChange={(event) => setPresetInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addFollowUpPreset();
                }
              }}
            />
            <button
              className="nudge-focus rounded-lg bg-[#07152d] px-3 py-2 text-xs font-black text-white disabled:cursor-not-allowed disabled:opacity-40"
              type="button"
              disabled={
                busy || !presetInput.trim() || state.followUpPresets.length >= MAX_FOLLOW_UP_PRESETS
              }
              onClick={addFollowUpPreset}
            >
              Add
            </button>
          </div>
          <p className="mt-2 text-[10px] text-[#8490a2]">
            {state.followUpPresets.length}/{MAX_FOLLOW_UP_PRESETS} custom intervals
          </p>
        </SettingsGroup>

        <SettingsGroup title="Privacy">
          <ul className="grid gap-1.5 text-xs leading-5 text-[#52627a]">
            <li>
              Nudge reads LinkedIn contact details plus message sender and timestamp metadata only
              to maintain your follow-up list.
            </li>
            <li>Data stays in this Chrome profile and is not synced.</li>
            <li>Nudge stores profile-image URLs, never the image files.</li>
            <li>LinkedIn message text is never stored or sent to the developer.</li>
            <li>No analytics, advertising trackers, or remote Nudge servers are used.</li>
          </ul>
        </SettingsGroup>

        <section className="rounded-2xl border border-[#efc2ba] bg-[#fff8f6] p-3">
          <h3 className="mb-2 px-2 text-xs font-black uppercase tracking-[0.14em] text-[#9e3525]">
            Danger zone
          </h3>
          <div className="flex items-center justify-between gap-3 px-2">
            <div>
              <p className="text-sm font-black text-[#76291e]">Delete all local data</p>
              <p className="mt-0.5 text-xs leading-4 text-[#8b5b54]">
                Export a backup first. This cannot be undone.
              </p>
            </div>
            <button
              className="nudge-focus shrink-0 rounded-lg bg-[#9e3525] px-3 py-2 text-xs font-black text-white"
              type="button"
              disabled={busy}
              onClick={() => void clearAllData()}
            >
              Delete all
            </button>
          </div>
        </section>

        <p className="text-center text-[10px] font-bold uppercase tracking-wider text-[#8490a2]">
          Nudge {version} · Local-only
        </p>
      </div>
    </aside>
  );
}

function SettingsGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#d8e0ec] bg-white p-3">
      <h3 className="mb-2 px-2 text-xs font-black uppercase tracking-[0.14em] text-[#17365f]">
        {title}
      </h3>
      <div className="px-2">{children}</div>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-[#f5f7fb] px-1 py-2">
      <span className="block text-sm font-black">{value}</span>
      <span className="text-[9px] font-bold uppercase tracking-wider text-[#637087]">{label}</span>
    </div>
  );
}
