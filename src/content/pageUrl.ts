import { isLinkedInMessagingUrl } from './parser';

export function resolveLinkedInPageUrl(frameUrl: string, topUrl?: string): string {
  return topUrl && isLinkedInMessagingUrl(topUrl) ? topUrl : frameUrl;
}
