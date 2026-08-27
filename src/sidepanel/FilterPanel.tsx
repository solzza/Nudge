import { useState } from 'react';
import { HEAT_EMOJIS, HEAT_LABELS } from '../shared/constants';
import { sendCommand } from '../shared/messages';
import type {
  ContactFilters,
  FollowUpFilter,
  Heat,
  LastSender,
  StatusOption,
  Tag,
} from '../shared/types';

type FilterPanelProps = {
  filters: ContactFilters;
  tabName: string;
  fixedFilterSummary: string;
  showStatusFilters: boolean;
  tags: Tag[];
  statusOptions: StatusOption[];
  onChange: (filters: ContactFilters) => void;
  onDataChange: () => Promise<void>;
  onReset: () => void;
  onCancel: () => void;
  onSave: () => Promise<void>;
};

function toggleValue<T>(values: T[], value: T): T[] {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

function CheckOption({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: () => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-[#eef2f8]">
      <input className="accent-[#ff6a16]" type="checkbox" checked={checked} onChange={onChange} />
      <span>{label}</span>
    </label>
  );
}

export function FilterPanel({
  filters,
  tabName,
  fixedFilterSummary,
  showStatusFilters,
  tags,
  statusOptions,
  onChange,
  onDataChange,
  onReset,
  onCancel,
  onSave,
}: FilterPanelProps) {
  const [newTag, setNewTag] = useState('');
  const [message, setMessage] = useState<string>();
  const [saving, setSaving] = useState(false);

  function update<K extends keyof ContactFilters>(key: K, value: ContactFilters[K]) {
    onChange({ ...filters, [key]: value });
  }

  async function createTag() {
    if (!newTag.trim()) return;
    try {
      await sendCommand({ type: 'CREATE_TAG', name: newTag });
      setNewTag('');
      await onDataChange();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not create tag.');
    }
  }

  async function removeTag(tag: Tag) {
    if (!window.confirm(`Delete the tag “${tag.name}”? It will be removed from every contact.`))
      return;
    await sendCommand({ type: 'DELETE_TAG', tagId: tag.id });
    update(
      'tagIds',
      filters.tagIds.filter((id) => id !== tag.id),
    );
    await onDataChange();
  }

  const followUpOptions: Array<[FollowUpFilter, string]> = [
    ['due_today', 'Due today'],
    ['overdue', 'Overdue'],
    ['this_week', 'This week'],
    ['none', 'No follow-up date'],
  ];

  async function save() {
    setSaving(true);
    try {
      await onSave();
    } finally {
      setSaving(false);
    }
  }

  return (
    <aside className="fixed inset-0 z-50 overflow-y-auto bg-[#f5f7fb] px-4 pb-8 pt-4 scrollbar-subtle">
      <div className="sticky top-0 z-10 -mx-4 -mt-4 mb-4 flex items-center justify-between border-b border-[#d8e0ec] bg-[#f5f7fb]/95 px-4 pb-3 pt-4 shadow-sm backdrop-blur">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#637087]">
            Saved tab view
          </p>
          <h2 className="max-w-48 truncate text-2xl font-black tracking-tight">{tabName}</h2>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            className="nudge-focus rounded-full border border-[#d8e0ec] bg-white px-3 py-1.5 text-xs font-bold"
            type="button"
            disabled={saving}
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            className="nudge-focus rounded-full bg-[#07152d] px-3 py-1.5 text-xs font-black text-white disabled:opacity-50"
            type="button"
            disabled={saving}
            onClick={() => void save()}
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
      {message && (
        <p className="mb-3 rounded-xl bg-[#fff0e5] p-3 text-sm text-[#9a5400]">{message}</p>
      )}
      <div className="mb-4 rounded-xl border border-[#d8e0ec] bg-white p-3">
        <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#17365f]">
          Base rule
        </p>
        <p className="mt-1 text-xs leading-5 text-[#637087]">{fixedFilterSummary}</p>
        <button
          className="mt-2 text-xs font-black text-[#9a5400] underline decoration-[#f5b34d] underline-offset-2"
          type="button"
          onClick={onReset}
        >
          Clear selected filters
        </button>
      </div>
      <div className="grid gap-4">
        <FilterGroup title="Follow-up">
          {followUpOptions.map(([value, label]) => (
            <CheckOption
              key={value}
              checked={filters.followUp.includes(value)}
              label={label}
              onChange={() => update('followUp', toggleValue(filters.followUp, value))}
            />
          ))}
        </FilterGroup>
        <FilterGroup title="Last contact">
          {[3, 7, 14, 30].map((days) => (
            <CheckOption
              key={days}
              checked={filters.lastContactDays.includes(days)}
              label={`${days}+ days`}
              onChange={() => update('lastContactDays', toggleValue(filters.lastContactDays, days))}
            />
          ))}
        </FilterGroup>
        <FilterGroup title="Last sender">
          {(
            [
              ['me', 'Me'],
              ['contact', 'Contact'],
            ] as Array<[LastSender, string]>
          ).map(([value, label]) => (
            <CheckOption
              key={value}
              checked={filters.lastSenders.includes(value)}
              label={label}
              onChange={() => update('lastSenders', toggleValue(filters.lastSenders, value))}
            />
          ))}
        </FilterGroup>
        {showStatusFilters && (
          <FilterGroup title="Status">
            {statusOptions.map((status) => (
              <CheckOption
                key={status.id}
                checked={filters.statuses.includes(status.id)}
                label={`${status.emoji} ${status.label}`}
                onChange={() => update('statuses', toggleValue(filters.statuses, status.id))}
              />
            ))}
          </FilterGroup>
        )}
        <FilterGroup title="Heat">
          {(Object.entries(HEAT_LABELS) as Array<[Heat, string]>).map(([value, label]) => (
            <CheckOption
              key={value}
              checked={filters.heats.includes(value)}
              label={`${HEAT_EMOJIS[value]} ${label}`}
              onChange={() => update('heats', toggleValue(filters.heats, value))}
            />
          ))}
        </FilterGroup>
        <FilterGroup title="Tags">
          {tags.length === 0 && <p className="px-2 text-sm text-[#637087]">No tags yet.</p>}
          {tags.map((tag) => (
            <div className="flex items-center gap-1" key={tag.id}>
              <div className="min-w-0 flex-1">
                <CheckOption
                  checked={filters.tagIds.includes(tag.id)}
                  label={tag.name}
                  onChange={() => update('tagIds', toggleValue(filters.tagIds, tag.id))}
                />
              </div>
              <button
                className="rounded-lg px-2 py-1 text-sm text-[#a43a19] hover:bg-[#fff0e5]"
                type="button"
                title={`Delete ${tag.name}`}
                onClick={() => void removeTag(tag)}
              >
                ×
              </button>
            </div>
          ))}
          <div className="mt-2 flex gap-2">
            <input
              className="min-w-0 flex-1 rounded-lg border border-[#d8e0ec] bg-white px-3 py-2 text-sm"
              placeholder="New tag"
              value={newTag}
              onChange={(event) => setNewTag(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void createTag();
              }}
            />
            <button
              className="rounded-lg bg-[#07152d] px-3 py-2 text-sm font-bold text-white"
              disabled={!newTag.trim()}
              type="button"
              onClick={() => void createTag()}
            >
              Add
            </button>
          </div>
        </FilterGroup>
      </div>
    </aside>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#d8e0ec] bg-white p-3">
      <h3 className="mb-2 px-2 text-xs font-black uppercase tracking-[0.14em] text-[#17365f]">
        {title}
      </h3>
      {children}
    </section>
  );
}
