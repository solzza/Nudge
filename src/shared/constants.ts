import type { Heat, ViewId } from './types';

export const STORAGE_KEY = 'nudge.state.v1';
export const SELECTED_CONTACT_KEY = 'nudge.selectedContactId';
export const BADGE_ALARM = 'nudge.refreshBadge';
export const LINKEDIN_MESSAGING_PROBE = 'NUDGE_LINKEDIN_MESSAGING_PROBE';
export const NUDGE_CONTACTS_CHANGED = 'NUDGE_CONTACTS_CHANGED';
export const NUDGE_OPEN_LINKEDIN_CONVERSATION = 'NUDGE_OPEN_LINKEDIN_CONVERSATION';

export const DEFAULT_STATUS_LABELS = {
  new: 'New',
  waiting: 'Waiting',
  in_process: 'In process',
  meeting_booked: 'Meeting booked',
} as const;

export const DEFAULT_STATUS_EMOJIS: Record<keyof typeof DEFAULT_STATUS_LABELS, string> = {
  new: '🌱',
  waiting: '⏳',
  in_process: '⚙️',
  meeting_booked: '📅',
};

export const LEGACY_STATUS_LABELS: Record<string, string> = {
  contacted: 'Contacted',
  replied: 'Replied',
  won: 'Won',
  not_now: 'Not now',
  closed: 'Closed',
};

export const LEGACY_STATUS_EMOJIS: Record<string, string> = {
  contacted: '👋',
  replied: '💬',
  won: '🏆',
  not_now: '⏸️',
  closed: '🔒',
};

export const HEAT_LABELS: Record<Heat, string> = {
  cold: 'Cold',
  warm: 'Warm',
  hot: 'Hot',
  ghost: 'Ghost',
};

export const HEAT_EMOJIS: Record<Heat, string> = {
  cold: '❄️',
  warm: '☀️',
  hot: '🔥',
  ghost: '👻',
};

export const VIEW_LABELS: Record<ViewId, string> = {
  today: 'Today',
  status: 'Status',
  all: 'All',
  missing: 'Missing',
  archived: 'Archived',
};
