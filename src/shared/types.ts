export type LocalDate = `${number}-${number}-${number}`;

export type ContactStatus = string;

export type Heat = 'cold' | 'warm' | 'hot' | 'ghost';
export type LastSender = 'me' | 'contact';

export type Contact = {
  id: string;
  linkedinConversationKey: string;
  linkedinConversationUrl: string;
  linkedinProfileUrl?: string;
  name: string;
  title?: string;
  company?: string;
  profileImageUrl?: string;
  tagIds: string[];
  status: ContactStatus;
  heat?: Heat;
  lastActivityAt?: string;
  lastInboundAt?: string;
  lastOutboundAt?: string;
  lastSender?: LastSender;
  nextFollowUpOn?: LocalDate;
  archivedAt?: string;
  note?: string;
  createdAt: string;
  updatedAt: string;
};

export type Tag = {
  id: string;
  name: string;
  normalizedName: string;
  createdAt: string;
};

export type CustomStatus = {
  id: string;
  name: string;
  normalizedName: string;
  createdAt: string;
};

export type StatusOption = {
  id: ContactStatus;
  label: string;
  emoji: string;
  custom: boolean;
};

export type StorageState = {
  schemaVersion: 1;
  contacts: Record<string, Contact>;
  tags: Record<string, Tag>;
  followUpPresets: number[];
  customStatuses: Record<string, CustomStatus>;
  statusLabelOverrides: Record<string, string>;
  statusOrder: string[];
  hiddenStatusIds: string[];
  tabFilters: Record<string, ContactFilters>;
};

export type StorageUsage = {
  bytesInUse: number;
  quotaBytes: number;
};

export type DetectedConversation = {
  linkedinConversationKey: string;
  linkedinConversationUrl: string;
  linkedinProfileUrl?: string;
  name: string;
  title?: string;
  company?: string;
  profileImageUrl?: string;
  lastActivityAt?: string;
  lastInboundAt?: string;
  lastOutboundAt?: string;
  lastSender?: LastSender;
  warnings: string[];
};

export type LinkedInConversationTarget = Pick<
  Contact,
  'linkedinConversationKey' | 'linkedinConversationUrl' | 'linkedinProfileUrl' | 'name'
>;

export type ContactPatch = {
  status?: ContactStatus;
  heat?: Heat | null;
  tagIds?: string[];
  nextFollowUpOn?: LocalDate | null;
  archivedAt?: string | null;
  note?: string | null;
};

export type ViewId = 'today' | 'status' | 'all' | 'missing' | 'archived';

export type FollowUpFilter = 'due_today' | 'overdue' | 'this_week' | 'none';
export type SortKey =
  'follow_up' | 'most_overdue' | 'oldest_contact' | 'latest_activity' | 'heat' | 'name';
export type SortDirection = 'ascending' | 'descending';

export type ContactFilters = {
  followUp: FollowUpFilter[];
  lastContactDays: number[];
  lastSenders: LastSender[];
  statuses: ContactStatus[];
  tagIds: string[];
  heats: Heat[];
};

export const EMPTY_FILTERS: ContactFilters = {
  followUp: [],
  lastContactDays: [],
  lastSenders: [],
  statuses: [],
  tagIds: [],
  heats: [],
};
