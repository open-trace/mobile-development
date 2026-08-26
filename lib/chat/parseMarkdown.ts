import type { Citation } from '@/lib/types/api';

export type InlineRun =
  | { type: 'text'; text: string; bold?: boolean; code?: boolean }
  | { type: 'citation'; marker: string; citation: Citation };

export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3; runs: InlineRun[] }
  | { type: 'paragraph'; runs: InlineRun[] }
  | { type: 'bullet-list'; items: InlineRun[][] }
  | { type: 'numbered-list'; items: InlineRun[][] }
  | { type: 'code-block'; code: string };

const HEADING_RE = /^(#{1,3})\s+(.*)$/;
const BULLET_RE = /^[-*]\s+(.*)$/;
const NUMBERED_RE = /^\d+[.)]\s+(.*)$/;
const FENCE_RE = /^```/;

function normalize(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/**
 * Resolves a `[...]` bracket's contents to one of the message's own citations. The model doesn't
 * consistently write a clean numeric marker (`[13]`) — it often writes the citation out in prose
 * instead (`[Academic | Some Title (1975)]`), so an exact `id` match is tried first and a fuzzy
 * match against the citation's own `text` second, rather than only ever recognizing `[13]`-style
 * markers and leaving everything else as literal bracketed text in the reply.
 */
function resolveCitation(bracketContents: string, citations: Citation[]): Citation | undefined {
  const byId = citations.find((c) => c.id === bracketContents.trim());
  if (byId) return byId;

  const target = normalize(bracketContents);
  if (target.length < 6) return undefined; // too short to fuzzy-match without false positives
  return citations.find((c) => {
    const citationNorm = normalize(c.text);
    return citationNorm.length > 0 && (citationNorm === target || citationNorm.includes(target) || target.includes(citationNorm));
  });
}

/** Splits a line/paragraph of text on **bold**, `code`, and citation brackets (`[13]` or a full
 * prose citation like `[Academic | Title (Year)]` — see resolveCitation). */
function parseInline(text: string, citations: Citation[]): InlineRun[] {
  const pattern = /\*\*(.+?)\*\*|`([^`]+?)`|\[([^[\]]+)\]/g;
  const runs: InlineRun[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text))) {
    if (match.index > lastIndex) {
      runs.push({ type: 'text', text: text.slice(lastIndex, match.index) });
    }
    if (match[1] !== undefined) {
      runs.push({ type: 'text', text: match[1], bold: true });
    } else if (match[2] !== undefined) {
      runs.push({ type: 'text', text: match[2], code: true });
    } else {
      const marker = match[3];
      const citation = resolveCitation(marker, citations);
      runs.push(citation ? { type: 'citation', marker, citation } : { type: 'text', text: match[0] });
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    runs.push({ type: 'text', text: text.slice(lastIndex) });
  }

  return runs;
}

/**
 * Turns assistant message content into block/inline structure (headings, paragraphs,
 * bullet/numbered lists, fenced code blocks; bold/inline-code/citations within each) so it can
 * render like a modern AI chat reply instead of a flat wall of text with literal markdown
 * symbols. Pure/DOM-free and directly testable. A `[...]` bracket that doesn't resolve to one of
 * the message's citations (see resolveCitation) still renders as literal text — never crashes,
 * never silently drops content.
 */
export function parseMarkdown(content: string, citations: Citation[]): MarkdownBlock[] {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: MarkdownBlock[] = [];
  let paragraphLines: string[] = [];

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return;
    const text = paragraphLines.join(' ').trim();
    if (text) blocks.push({ type: 'paragraph', runs: parseInline(text, citations) });
    paragraphLines = [];
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    if (FENCE_RE.test(line.trim())) {
      flushParagraph();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !FENCE_RE.test(lines[i].trim())) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1; // skip the closing fence
      blocks.push({ type: 'code-block', code: codeLines.join('\n') });
      continue;
    }

    const heading = line.match(HEADING_RE);
    if (heading) {
      flushParagraph();
      blocks.push({
        type: 'heading',
        level: heading[1].length as 1 | 2 | 3,
        runs: parseInline(heading[2].trim(), citations),
      });
      i += 1;
      continue;
    }

    if (BULLET_RE.test(line)) {
      flushParagraph();
      const items: InlineRun[][] = [];
      while (i < lines.length && BULLET_RE.test(lines[i])) {
        items.push(parseInline(lines[i].match(BULLET_RE)![1].trim(), citations));
        i += 1;
      }
      blocks.push({ type: 'bullet-list', items });
      continue;
    }

    if (NUMBERED_RE.test(line)) {
      flushParagraph();
      const items: InlineRun[][] = [];
      while (i < lines.length && NUMBERED_RE.test(lines[i])) {
        items.push(parseInline(lines[i].match(NUMBERED_RE)![1].trim(), citations));
        i += 1;
      }
      blocks.push({ type: 'numbered-list', items });
      continue;
    }

    if (line.trim() === '') {
      flushParagraph();
      i += 1;
      continue;
    }

    paragraphLines.push(line.trim());
    i += 1;
  }
  flushParagraph();

  return blocks;
}
