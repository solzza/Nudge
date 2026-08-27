export function normalizeText(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('en');
}

export function normalizeLinkedInUrl(value: string): string {
  try {
    const url = new URL(value, 'https://www.linkedin.com');
    url.protocol = 'https:';
    url.hostname = 'www.linkedin.com';
    url.hash = '';
    url.search = '';
    url.pathname = url.pathname.replace(/\/+$/, '') || '/';
    return url.toString();
  } catch {
    return value.trim();
  }
}

export function normalizeLinkedInConversationUrl(value: string): string {
  try {
    const url = new URL(value, 'https://www.linkedin.com');
    url.protocol = 'https:';
    url.hostname = 'www.linkedin.com';
    url.hash = '';
    url.pathname = `${url.pathname.replace(/\/+$/, '') || '/'}${url.pathname === '/' ? '' : '/'}`;
    return url.toString();
  } catch {
    return value.trim();
  }
}

export function conversationKeyFromUrl(value: string): string | undefined {
  try {
    const url = new URL(value, 'https://www.linkedin.com');
    const match = url.pathname.match(/\/messaging\/thread\/([^/]+)/i);
    if (match?.[1]) return decodeURIComponent(match[1]);
    const queryKey =
      url.searchParams.get('conversationUrn') ?? url.searchParams.get('conversationId');
    return queryKey ? decodeURIComponent(queryKey) : undefined;
  } catch {
    return undefined;
  }
}
