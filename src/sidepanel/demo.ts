import { addDays, toLocalDate } from '../shared/dates';
import type { Contact, StorageState } from '../shared/types';

const today = toLocalDate();
const now = new Date();

function activityDaysAgo(days: number): string {
  const value = new Date(now);
  value.setDate(value.getDate() - days);
  return value.toISOString();
}

function demoContact(id: string, values: Partial<Contact>): Contact {
  return {
    id,
    linkedinConversationKey: `demo-${id}`,
    linkedinConversationUrl: `https://www.linkedin.com/messaging/thread/demo-${id}/`,
    name: id === 'johan' ? 'Johan Nilsson' : id === 'anna' ? 'Anna Svensson' : 'Marcus Lind',
    tagIds: [],
    status: 'new',
    createdAt: activityDaysAgo(40),
    updatedAt: activityDaysAgo(1),
    ...values,
  };
}

export const DEMO_STATE: StorageState = {
  schemaVersion: 1,
  followUpPresets: [3, 7, 14, 30],
  customStatuses: {},
  statusLabelOverrides: {},
  statusOrder: [],
  hiddenStatusIds: [],
  tabFilters: {},
  tags: {
    cio: { id: 'cio', name: 'CIO', normalizedName: 'cio', createdAt: activityDaysAgo(60) },
    hot: {
      id: 'hot',
      name: 'Priority',
      normalizedName: 'priority',
      createdAt: activityDaysAgo(60),
    },
    legal: { id: 'legal', name: 'Legal', normalizedName: 'legal', createdAt: activityDaysAgo(60) },
  },
  contacts: {
    johan: demoContact('johan', {
      title: 'CIO',
      company: 'Company AB',
      tagIds: ['cio', 'hot'],
      heat: 'hot',
      lastSender: 'me',
      lastActivityAt: activityDaysAgo(9),
      lastOutboundAt: activityDaysAgo(9),
      nextFollowUpOn: addDays(today, -2),
    }),
    anna: demoContact('anna', {
      title: 'Head of Legal',
      company: 'North Group',
      tagIds: ['legal'],
      status: 'in_process',
      heat: 'warm',
      lastSender: 'contact',
      lastActivityAt: activityDaysAgo(4),
      lastInboundAt: activityDaysAgo(4),
      nextFollowUpOn: today,
    }),
    marcus: demoContact('marcus', {
      title: 'CISO',
      company: 'Example Tech',
      status: 'waiting',
      lastSender: 'me',
      lastActivityAt: activityDaysAgo(16),
      lastOutboundAt: activityDaysAgo(16),
      nextFollowUpOn: addDays(today, 12),
    }),
  },
};
