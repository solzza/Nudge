import { useState } from 'react';
import { HEAT_EMOJIS, HEAT_LABELS } from '../shared/constants';
import { addDays, followUpTone, formatFollowUp, toLocalDate } from '../shared/dates';
import type { FollowUpTone } from '../shared/dates';
import { DEFAULT_FOLLOW_UP_PRESET_DAYS } from '../shared/followUpPresets';
import { sendCommand } from '../shared/messages';
import { cleanContactName, professionalLine } from '../shared/professional';
import type {
  Contact,
  ContactPatch,
  ContactStatus,
  Heat,
  LocalDate,
  StatusOption,
  Tag,
} from '../shared/types';

type InlinePanel = 'tags' | 'heat' | 'follow-up' | 'note' | 'actions';

type ContactCardProps = {
  contact: Contact;
  tags: Record<string, Tag>;
  statusOptions: StatusOption[];
  followUpPresets?: number[];
  highlighted?: boolean;
  onDataChange: () => Promise<void>;
};

export function ContactCard({
  contact,
  tags,
  statusOptions,
  followUpPresets = [...DEFAULT_FOLLOW_UP_PRESET_DAYS],
  highlighted = false,
  onDataChange,
}: ContactCardProps) {
  const [activePanel, setActivePanel] = useState<InlinePanel>();
  const [date, setDate] = useState<LocalDate>(contact.nextFollowUpOn ?? toLocalDate());
  const [note, setNote] = useState(contact.note ?? '');
  const [newTagName, setNewTagName] = useState('');
  const [creatingTag, setCreatingTag] = useState(false);
  const [error, setError] = useState<string>();
  const availableTags = Object.values(tags).sort((a, b) => a.name.localeCompare(b.name));
  const assignedTags = contact.tagIds.flatMap((tagId) => (tags[tagId] ? [tags[tagId]] : []));
  const roleAndCompany = professionalLine(contact.title, contact.company);
  const displayName = cleanContactName(contact.name) ?? contact.name;

  async function patch(values: ContactPatch, closePanel = true): Promise<boolean> {
    try {
      await sendCommand({ type: 'PATCH_CONTACT', contactId: contact.id, patch: values });
      setError(undefined);
      if (closePanel) setActivePanel(undefined);
      await onDataChange();
      return true;
    } catch (patchError) {
      setError(patchError instanceof Error ? patchError.message : 'Could not update contact.');
      return false;
    }
  }

  async function openLinkedInConversation() {
    try {
      await sendCommand({
        type: 'OPEN_LINKEDIN_CONVERSATION',
        contactId: contact.id,
      });
      setError(undefined);
    } catch (openError) {
      setError(openError instanceof Error ? openError.message : 'Could not open LinkedIn chat.');
    }
  }

  async function removeContact() {
    if (
      !window.confirm(
        `Remove ${displayName} from Nudge? Their note, tags, status and follow-up will be deleted. The LinkedIn conversation is not affected.`,
      )
    ) {
      return;
    }
    try {
      await sendCommand({ type: 'DELETE_CONTACT', contactId: contact.id });
      setActivePanel(undefined);
      setError(undefined);
      await onDataChange();
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : 'Could not remove contact.');
    }
  }

  function togglePanel(panel: InlinePanel) {
    if (activePanel === panel) {
      setActivePanel(undefined);
      return;
    }
    if (panel === 'note') setNote(contact.note ?? '');
    if (panel === 'follow-up') {
      setDate(contact.nextFollowUpOn ?? toLocalDate());
    }
    setActivePanel(panel);
  }

  function toggleTag(tagId: string) {
    void patch({
      tagIds: contact.tagIds.includes(tagId)
        ? contact.tagIds.filter((id) => id !== tagId)
        : [...contact.tagIds, tagId],
    });
  }

  function selectHeat(heat?: Heat) {
    void patch({ heat: heat ?? null });
  }

  async function createAndAssignTag() {
    const name = newTagName.trim();
    if (!name || creatingTag) return;
    setCreatingTag(true);
    try {
      const tag = await sendCommand<Tag>({ type: 'CREATE_TAG', name });
      const tagIds = [...new Set([...contact.tagIds, tag.id])];
      await sendCommand({ type: 'PATCH_CONTACT', contactId: contact.id, patch: { tagIds } });
      setNewTagName('');
      setError(undefined);
      setActivePanel(undefined);
      await onDataChange();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Could not create tag.');
    } finally {
      setCreatingTag(false);
    }
  }

  const followUpLabel = contact.nextFollowUpOn
    ? formatFollowUp(contact.nextFollowUpOn).replace('Follow-up ', '')
    : 'Follow-up';

  return (
    <article
      id={`contact-${contact.id}`}
      className={`w-full min-w-0 max-w-full overflow-hidden rounded-lg border p-2.5 transition ${
        highlighted
          ? 'border-[#ff6a16] bg-[#fff3cf] shadow-[0_0_0_4px_rgba(255,106,22,0.22)]'
          : 'border-[#d8e0ec] bg-white shadow-sm'
      }`}
      data-highlighted={highlighted}
    >
      <div className="flex w-full min-w-0 items-start gap-2 overflow-hidden">
        {contact.profileImageUrl ? (
          <img
            className="h-9 w-9 shrink-0 rounded-full bg-[#e9eef6] object-cover"
            src={contact.profileImageUrl}
            alt=""
          />
        ) : (
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#fff2c2] text-xs font-black text-[#7a4b00]">
            {displayName.charAt(0)}
          </span>
        )}
        <div className="min-w-0 flex-1 overflow-hidden">
          <strong className="block truncate text-[13px] leading-4 tracking-tight">
            {displayName}
          </strong>
          {roleAndCompany && (
            <span className="block truncate text-[10px] leading-4 text-[#637087]">
              {roleAndCompany}
            </span>
          )}
          <div
            className="mt-0.5 flex min-w-0 flex-nowrap items-center gap-1 overflow-hidden"
            data-testid="assigned-tags"
          >
            {assignedTags.map((tag) => (
              <span
                className="min-w-0 max-w-24 truncate rounded-full bg-[#fff2c2] px-1.5 py-0.5 text-[9px] font-bold leading-none text-[#7a4b00]"
                key={tag.id}
              >
                {tag.name}
              </span>
            ))}
            <button
              className="nudge-focus grid h-4 w-4 shrink-0 place-items-center rounded-full border border-[#d8e0ec] bg-white p-0 text-[#52627a]"
              type="button"
              title="Manage tags"
              aria-label={`Manage tags for ${displayName}`}
              aria-expanded={activePanel === 'tags'}
              onClick={() => togglePanel('tags')}
            >
              <svg aria-hidden="true" viewBox="0 0 8 8" className="h-2 w-2">
                <path
                  d="M4 1v6M1 4h6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        </div>
        <div className="flex shrink-0 gap-1">
          <button
            className="nudge-focus grid h-7 w-7 shrink-0 place-items-center rounded-md border border-[#d8e0ec] bg-white text-[#17365f]"
            type="button"
            title="Open LinkedIn chat"
            aria-label={`Open LinkedIn chat with ${displayName}`}
            onClick={() => void openLinkedInConversation()}
          >
            <ChatIcon />
          </button>
          <button
            className={`nudge-focus grid h-7 w-6 shrink-0 place-items-center rounded-md border border-[#d8e0ec] bg-white text-sm font-black leading-none text-[#52627a] ${activePanel === 'actions' ? 'border-[#f59a0a] bg-[#fff2c2] text-[#7a4b00]' : ''}`}
            type="button"
            title="More actions"
            aria-label={`More actions for ${displayName}`}
            aria-expanded={activePanel === 'actions'}
            onClick={() => togglePanel('actions')}
          >
            ⋯
          </button>
        </div>
      </div>

      <div className="mt-1.5 grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-1 overflow-hidden">
        <select
          className="nudge-focus w-full min-w-0 max-w-full rounded-md border border-[#d8e0ec] bg-white px-1.5 py-1 text-[10px] font-bold"
          value={contact.status}
          aria-label={`Status for ${displayName}`}
          onChange={(event) => void patch({ status: event.target.value as ContactStatus }, false)}
        >
          {statusOptions.map((status) => (
            <option key={status.id} value={status.id}>
              {status.emoji} {status.label}
            </option>
          ))}
        </select>
        <button
          className={`nudge-focus flex min-w-[72px] max-w-[92px] items-center justify-between gap-1 whitespace-nowrap rounded-full border px-2 py-1 text-[9px] font-black transition ${contact.heat ? HEAT_SELECTED_CLASSES[contact.heat] : 'border-[#cbd5e3] bg-[#eef2f8] text-[#52627a]'}`}
          type="button"
          aria-label={`Heat for ${displayName}`}
          aria-expanded={activePanel === 'heat'}
          onClick={() => togglePanel('heat')}
        >
          <span className="truncate">
            {contact.heat ? `${HEAT_EMOJIS[contact.heat]} ${HEAT_LABELS[contact.heat]}` : '+ Heat'}
          </span>
          <span aria-hidden="true" className="text-[8px] opacity-70">
            ▾
          </span>
        </button>
      </div>

      {activePanel === 'heat' && (
        <InlinePanelFrame title="Choose Heat">
          <div className="grid grid-cols-2 gap-1">
            {(Object.entries(HEAT_LABELS) as Array<[Heat, string]>).map(([value, label]) => (
              <button
                className={`nudge-focus rounded-full border px-2 py-1 text-[10px] font-black ${contact.heat === value ? HEAT_SELECTED_CLASSES[value] : HEAT_IDLE_CLASSES[value]}`}
                key={value}
                type="button"
                aria-label={`Choose ${label} for ${displayName}`}
                aria-pressed={contact.heat === value}
                onClick={() => selectHeat(value)}
              >
                {HEAT_EMOJIS[value]} {label}
              </button>
            ))}
            <button
              className="nudge-focus col-span-2 rounded-full border border-[#cbd5e3] bg-white px-2 py-1 text-[10px] font-bold text-[#52627a]"
              type="button"
              onClick={() => selectHeat(undefined)}
            >
              No heat
            </button>
          </div>
        </InlinePanelFrame>
      )}

      <div className="mt-1 grid w-full min-w-0 grid-cols-2 gap-1 overflow-hidden">
        <ControlButton
          active={activePanel === 'follow-up'}
          label={followUpLabel}
          title={formatFollowUp(contact.nextFollowUpOn)}
          tone={followUpTone(contact.nextFollowUpOn)}
          onClick={() => togglePanel('follow-up')}
        />
        <ControlButton
          active={activePanel === 'note'}
          label={contact.note ? 'Note ✓' : 'Note'}
          onClick={() => togglePanel('note')}
        />
      </div>

      {error && <p className="mt-2 rounded-lg bg-[#fff0e5] p-2 text-xs text-[#a43a19]">{error}</p>}

      {activePanel === 'actions' && (
        <InlinePanelFrame title="Contact actions">
          <button
            className="nudge-focus mb-1.5 flex w-full items-center gap-2 rounded-lg border border-[#d8e0ec] bg-white px-3 py-2 text-left text-xs font-black text-[#17365f] hover:bg-[#f5f7fb]"
            type="button"
            onClick={() =>
              void patch({ archivedAt: contact.archivedAt ? null : new Date().toISOString() })
            }
          >
            <span className="grid h-5 w-5 place-items-center text-[#52627a]">
              {contact.archivedAt ? <RestoreIcon /> : <ArchiveIcon />}
            </span>
            <span>
              {contact.archivedAt ? 'Restore contact' : 'Archive contact'}
              <span className="mt-0.5 block text-[10px] font-medium text-[#637087]">
                {contact.archivedAt
                  ? 'Return this contact to active Nudge views.'
                  : 'Hide this contact from active Nudge views.'}
              </span>
            </span>
          </button>
          <button
            className="nudge-focus w-full rounded-lg border border-[#efc2ba] bg-[#fff8f6] px-3 py-2 text-left text-xs font-black text-[#9e3525] hover:bg-[#fff0ed]"
            type="button"
            onClick={() => void removeContact()}
          >
            Remove from Nudge
            <span className="mt-0.5 block text-[10px] font-medium text-[#8b5b54]">
              Keeps the LinkedIn conversation, but deletes all Nudge data for this contact.
            </span>
          </button>
        </InlinePanelFrame>
      )}

      {activePanel === 'tags' && (
        <InlinePanelFrame title="Edit tags">
          <div className="flex flex-wrap gap-1.5">
            {availableTags.length === 0 && (
              <span className="text-xs text-[#637087]">No tags yet. Create one below.</span>
            )}
            {availableTags.map((tag) => (
              <button
                className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                  contact.tagIds.includes(tag.id)
                    ? 'border-[#f59a0a] bg-[#fff2c2] text-[#7a4b00]'
                    : 'border-[#d8e0ec] bg-white text-[#52627a]'
                }`}
                key={tag.id}
                type="button"
                onClick={() => toggleTag(tag.id)}
              >
                {tag.name}
              </button>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-1.5">
            <input
              className="min-w-0 rounded-md border border-[#d8e0ec] bg-white px-2 py-1.5 text-[11px]"
              aria-label={`New tag for ${displayName}`}
              placeholder="New tag"
              value={newTagName}
              onChange={(event) => setNewTagName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  void createAndAssignTag();
                }
              }}
            />
            <button
              className="rounded-md bg-[#07152d] px-2.5 text-[10px] font-black text-white disabled:cursor-not-allowed disabled:opacity-40"
              type="button"
              disabled={!newTagName.trim() || creatingTag}
              onClick={() => void createAndAssignTag()}
            >
              {creatingTag ? 'Adding…' : 'Add'}
            </button>
          </div>
        </InlinePanelFrame>
      )}

      {activePanel === 'follow-up' && (
        <InlinePanelFrame title="Follow-up">
          <div className="flex flex-wrap gap-1.5">
            {[0, ...followUpPresets].map((days) => (
              <button
                className="rounded-lg border border-[#d8e0ec] bg-white px-2.5 py-1.5 text-xs font-bold"
                key={days}
                type="button"
                onClick={() =>
                  void patch({
                    nextFollowUpOn: addDays(toLocalDate(), days),
                  })
                }
              >
                {days === 0 ? 'Today' : `+${days}d`}
              </button>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-[1fr_auto] gap-1.5">
            <input
              className="min-w-0 rounded-lg border border-[#d8e0ec] bg-white px-2 py-1.5 text-xs"
              type="date"
              aria-label={`Custom follow-up date for ${displayName}`}
              value={date}
              onChange={(event) => setDate(event.target.value as LocalDate)}
            />
            <button
              className="rounded-lg bg-[#07152d] px-2.5 text-xs font-bold text-white"
              type="button"
              onClick={() => void patch({ nextFollowUpOn: date })}
            >
              Set
            </button>
          </div>
        </InlinePanelFrame>
      )}

      {activePanel === 'note' && (
        <InlinePanelFrame title="Note">
          <textarea
            className="min-h-16 w-full resize-y rounded-lg border border-[#d8e0ec] bg-white p-2 text-xs"
            maxLength={280}
            aria-label={`Note for ${displayName}`}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <div className="mt-1 flex items-center justify-between text-[11px] text-[#637087]">
            <span>{note.length}/280</span>
            <button
              className="rounded-lg bg-[#07152d] px-2.5 py-1.5 font-bold text-white disabled:opacity-40"
              type="button"
              disabled={note === (contact.note ?? '')}
              onClick={() => void patch({ note })}
            >
              Save
            </button>
          </div>
        </InlinePanelFrame>
      )}
    </article>
  );
}

const HEAT_SELECTED_CLASSES: Record<Heat, string> = {
  cold: 'border-[#2879ba] bg-[#2879ba] text-white',
  warm: 'border-[#d99a18] bg-[#f0b62f] text-[#352300]',
  hot: 'border-[#d94728] bg-[#e85a38] text-white',
  ghost: 'border-[#6d50a3] bg-[#7c60b1] text-white',
};

const HEAT_IDLE_CLASSES: Record<Heat, string> = {
  cold: 'border-[#8bb7d9] bg-[#e7f1f8] text-[#245d88]',
  warm: 'border-[#e4c26f] bg-[#fbf2d7] text-[#75520b]',
  hot: 'border-[#e6a18f] bg-[#f9e7e2] text-[#923921]',
  ghost: 'border-[#b4a4cf] bg-[#eeeaf5] text-[#58427d]',
};

function ArchiveIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5">
      <path
        d="M2.5 4.5h11v8h-11zM1.75 2.5h12.5v2h-12.5zM6 7h4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function RestoreIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5">
      <path
        d="M4.25 5H1.75V2.5M2 4.75A6 6 0 1 1 2.6 12M8 4.75v3.5l2.25 1.25"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChatIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4">
      <path
        d="M3.25 3.25h9.5c.83 0 1.5.67 1.5 1.5v5c0 .83-.67 1.5-1.5 1.5H7l-3.25 2v-2H3.25c-.83 0-1.5-.67-1.5-1.5v-5c0-.83.67-1.5 1.5-1.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ControlButton({
  active,
  label,
  onClick,
  title,
  tone = 'neutral',
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  title?: string;
  tone?: FollowUpTone;
}) {
  const toneClasses: Record<FollowUpTone, string> = {
    neutral: 'bg-[#eef2f8] text-[#52627a]',
    overdue: 'bg-[#e79a8c] text-[#5c2119]',
    today: 'bg-[#f3b34f] text-[#4d3000]',
    soon: 'bg-[#eadb68] text-[#494100]',
    week: 'bg-[#87bee0] text-[#173d53]',
    later: 'bg-[#8fc7a0] text-[#21472c]',
  };

  return (
    <button
      className={`nudge-focus min-w-0 truncate rounded-md px-1 py-1 text-[9px] font-black ${
        active ? 'bg-[#17365f] text-white' : toneClasses[tone]
      }`}
      type="button"
      title={title ?? label}
      aria-expanded={active}
      data-follow-up-tone={tone}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function InlinePanelFrame({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-1.5 rounded-md border border-[#d8e0ec] bg-[#f4f6fa] p-2">
      <h3 className="mb-1.5 text-[9px] font-black uppercase tracking-[0.14em] text-[#637087]">
        {title}
      </h3>
      {children}
    </section>
  );
}
