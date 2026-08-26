import type { IconSymbolName } from '@/components/ui/icon-symbol';
import type { Citation } from '@/lib/types/api';

const KIND_ICONS: Record<string, IconSymbolName> = {
  academic: 'book.closed',
};

export function iconForKind(kind: string): IconSymbolName {
  return KIND_ICONS[kind.toLowerCase()] ?? 'globe';
}

export function labelForKind(kind: string): string {
  return kind.length ? kind.charAt(0).toUpperCase() + kind.slice(1) : 'Source';
}

export function domainFromUrl(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/^www\./i, '').split(/[/?#]/)[0];
}

/** The backend doesn't send a url for most academic citations — rather than a dead card, fall
 * back to a web search for the citation's own title so there's always somewhere to tap through. */
export function searchUrlFor(text: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(text)}`;
}

/** Short, single-line label for a citation: its domain when it has a direct link, otherwise its
 * own citation text with the leading "[Kind] " prefix stripped (the icon already conveys kind). */
export function shortLabelFor(citation: Citation): string {
  if (citation.url) return domainFromUrl(citation.url);
  return citation.text.replace(/^\[[^\]]+\]\s*/, '');
}
