const PRESENCE_OR_DEVICE_PATTERNS = [
  /^(?:mobile|desktop|web|mobil|dator|online|offline)$/i,
  /\bstatus\s+(?:is|är)\b/i,
  /\b(?:reachable|available)\s+(?:on\s+)?(?:mobile|desktop|web)\b/i,
  /\b(?:last active|active now|online now|senast aktiv|aktiv nu)\b/i,
  /\bactive\s+\d+\s*(?:m|min|mins|h|hr|hrs|d|day|days|w|week|weeks)(?:\s+ago)?\b/i,
  /\b\d+\s*(?:m|min|mins|h|hr|hrs|d|day|days|w|week|weeks)\s+ago\b/i,
  /\b\d+\s*(?:min|tim|timmar|dag|dagar|vecka|veckor)\s+sedan\b/i,
  /\baktiv\s+för\s+\d+\b/i,
  /\b(?:on|via|using)\s+(?:mobile|desktop|web)\b/i,
  /\b(?:på mobilen|via mobil|mobil enhet|stationär enhet)\b/i,
];

export function cleanProfessionalText(value: string | undefined): string | undefined {
  const cleaned = value?.replace(/\s+/g, ' ').trim();
  if (!cleaned) return undefined;
  return PRESENCE_OR_DEVICE_PATTERNS.some((pattern) => pattern.test(cleaned)) ? undefined : cleaned;
}

export function cleanContactName(value: string | undefined): string | undefined {
  const cleaned = value?.replace(/\s+/g, ' ').trim();
  if (!cleaned) return undefined;
  const withoutPresence = cleaned
    .replace(/\s+status\s+(?:is|är)\b.*$/i, '')
    .replace(/\s+(?:last active|active now|online now|senast aktiv|aktiv nu)\b.*$/i, '')
    .replace(
      /\s+(?:mobile|desktop|web|mobil|dator)\s*[·•]\s*\d+\s*(?:m|min|h|hr|d|day|w|week)s?\s+(?:ago|sedan)\b.*$/i,
      '',
    )
    .trim();
  return withoutPresence || undefined;
}

export function parseProfessionalSubtitle(value: string | undefined): {
  title?: string;
  company?: string;
} {
  const parts = (value ?? '')
    .split(/\s*[·•]\s*/)
    .map((part) => cleanProfessionalText(part))
    .filter((part): part is string => Boolean(part));
  if (parts.length === 0) return {};

  const titleAndCompany = parts[0]?.split(/\s+(?:at|på)\s+/i) ?? [];
  const title = cleanProfessionalText(titleAndCompany[0]);
  const companyParts = [...titleAndCompany.slice(1), ...parts.slice(1)]
    .map((part) => cleanProfessionalText(part))
    .filter((part): part is string => Boolean(part));
  const company = companyParts.length > 0 ? companyParts.join(' · ') : undefined;
  return { title, company };
}

export function professionalLine(title?: string, company?: string): string | undefined {
  const values = [cleanProfessionalText(title), cleanProfessionalText(company)].filter(
    (value): value is string => Boolean(value),
  );
  return values.length > 0 ? values.join(' · ') : undefined;
}
