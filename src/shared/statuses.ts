import {
  DEFAULT_STATUS_EMOJIS,
  DEFAULT_STATUS_LABELS,
  LEGACY_STATUS_EMOJIS,
  LEGACY_STATUS_LABELS,
} from './constants';
import { normalizeText } from './identity';
import type { Contact, CustomStatus, StatusOption } from './types';

export const DEFAULT_STATUS_OPTIONS: StatusOption[] = Object.entries(DEFAULT_STATUS_LABELS).map(
  ([id, label]) => ({
    id,
    label,
    emoji: DEFAULT_STATUS_EMOJIS[id as keyof typeof DEFAULT_STATUS_LABELS],
    custom: false,
  }),
);

export function statusEmoji(name: string): string {
  const value = normalizeText(name);
  if (/meeting|booked|calendar|call|möte|mote|samtal/.test(value)) return '📅';
  if (/wait|pending|vänt|vant/.test(value)) return '⏳';
  if (/process|progress|working|pågår|pagar/.test(value)) return '⚙️';
  if (/qualified|approved|ready|kvalific|godkänd|godkand/.test(value)) return '✅';
  if (/proposal|offer|quote|offert|förslag|forslag/.test(value)) return '📄';
  if (/negotiat|deal|förhand|forhand/.test(value)) return '🤝';
  if (/won|signed|customer|vunnen|kund/.test(value)) return '🏆';
  if (/lost|rejected|förlor|forlor|avböj|avboj/.test(value)) return '❌';
  if (/follow|remind|återkop|aterkop|påminn|paminn/.test(value)) return '🔔';
  if (/pause|later|not now|vilande|senare/.test(value)) return '⏸️';
  if (/contact|outreach|kontakt/.test(value)) return '👋';
  if (/reply|response|svar/.test(value)) return '💬';
  if (/hot|priority|urgent|prioritet/.test(value)) return '🔥';
  if (/new|ny/.test(value)) return '🌱';
  return '🏷️';
}

function fallbackLabel(id: string): string {
  return id
    .replace(/^custom:/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function buildStatusOptions(
  customStatuses: Record<string, CustomStatus>,
  contacts: Contact[],
  labelOverrides: Record<string, string> = {},
): StatusOption[] {
  const options = [...DEFAULT_STATUS_OPTIONS];
  const known = new Set(options.map((option) => option.id));

  for (const status of Object.values(customStatuses).sort((a, b) => a.name.localeCompare(b.name))) {
    if (known.has(status.id)) continue;
    known.add(status.id);
    options.push({
      id: status.id,
      label: status.name,
      emoji: statusEmoji(status.name),
      custom: true,
    });
  }
  for (const contact of contacts) {
    if (known.has(contact.status)) continue;
    known.add(contact.status);
    options.push({
      id: contact.status,
      label: LEGACY_STATUS_LABELS[contact.status] ?? fallbackLabel(contact.status),
      emoji:
        LEGACY_STATUS_EMOJIS[contact.status] ??
        statusEmoji(LEGACY_STATUS_LABELS[contact.status] ?? fallbackLabel(contact.status)),
      custom: false,
    });
  }
  return options.map((option) => {
    const label = labelOverrides[option.id]?.trim();
    return label ? { ...option, label, emoji: statusEmoji(label) } : option;
  });
}

export function orderStatusOptions(options: StatusOption[], statusOrder: string[]): StatusOption[] {
  const rank = new Map(statusOrder.map((id, index) => [id, index]));
  const fallbackStart = statusOrder.length;
  const originalRank = new Map(options.map((option, index) => [option.id, index]));
  return [...options].sort(
    (a, b) =>
      (rank.get(a.id) ?? fallbackStart + (originalRank.get(a.id) ?? 0)) -
      (rank.get(b.id) ?? fallbackStart + (originalRank.get(b.id) ?? 0)),
  );
}

export function previewStatusReorder(
  statusIds: string[],
  draggedId: string,
  targetId: string,
): string[] {
  const fromIndex = statusIds.indexOf(draggedId);
  const targetIndex = statusIds.indexOf(targetId);
  if (fromIndex < 0 || targetIndex < 0 || fromIndex === targetIndex) return statusIds;

  const reordered = [...statusIds];
  reordered.splice(fromIndex, 1);
  const nextTargetIndex = reordered.indexOf(targetId);
  reordered.splice(nextTargetIndex + (fromIndex < targetIndex ? 1 : 0), 0, draggedId);
  return reordered;
}

export function mergeVisibleStatusOrder(
  allStatusIds: string[],
  visibleStatusIds: string[],
): string[] {
  const visible = new Set(visibleStatusIds);
  let visibleIndex = 0;
  return allStatusIds.map((statusId) => {
    if (!visible.has(statusId)) return statusId;
    const nextVisibleStatusId = visibleStatusIds[visibleIndex++];
    return nextVisibleStatusId ?? statusId;
  });
}
