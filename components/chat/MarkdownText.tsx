import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ReactNode } from 'react';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors, Fonts, Radii, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { iconForKind, shortLabelFor } from '@/lib/chat/citationDisplay';
import { parseMarkdown, type InlineRun } from '@/lib/chat/parseMarkdown';
import type { Citation } from '@/lib/types/api';

interface MarkdownTextProps {
  content: string;
  citations: Citation[];
  textColor: string;
  onOpenCitations: () => void;
  footer?: ReactNode;
}

/** Renders assistant message content with real formatting and a single source-chip row below it. */
export function MarkdownText({ content, citations, textColor, onOpenCitations, footer }: MarkdownTextProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const blocks = parseMarkdown(content, citations);

  const renderTextRuns = (runs: InlineRun[], keyPrefix: string) =>
    runs
      .filter((run): run is Extract<InlineRun, { type: 'text' }> => run.type === 'text')
      .map((run, i) => (
        <Text
          key={`${keyPrefix}-${i}`}
          style={[
            { color: textColor },
            run.bold ? { fontFamily: Fonts.display } : null,
            run.code ? [styles.inlineCode, { color: colors.ledger, fontFamily: Fonts.mono }] : null,
          ]}
        >
          {run.text}
        </Text>
      ));

  const renderSourceChips = () => {
    if (citations.length === 0) return null;
    return (
      <View style={styles.sourcesRow}>
        {citations.map((citation) => (
          <Pressable
            key={citation.id}
            onPress={onOpenCitations}
            accessibilityRole="button"
            accessibilityLabel={`Open source ${shortLabelFor(citation)}`}
            style={({ pressed }) => [
              styles.sourceChip,
              { backgroundColor: colors.paperMuted, borderColor: colors.border },
              pressed && styles.sourceChipPressed,
            ]}
          >
            <IconSymbol name={iconForKind(citation.kind)} size={12} color={colors.icon} />
            <Text numberOfLines={1} style={[styles.sourceChipText, { color: colors.icon }]}>
              {shortLabelFor(citation)}
            </Text>
          </Pressable>
        ))}
      </View>
    );
  };

  return (
    <View>
      {blocks.map((block, i) => {
        const key = `block-${i}`;

        if (block.type === 'heading') {
          return (
            <View key={key} style={styles.block}>
              <Text
                selectable
                style={[
                  styles.heading,
                  block.level === 1 ? styles.h1 : block.level === 2 ? styles.h2 : styles.h3,
                  { color: textColor, fontFamily: Fonts.display },
                ]}
              >
                {renderTextRuns(block.runs, key)}
              </Text>
            </View>
          );
        }

        if (block.type === 'paragraph') {
          return (
            <View key={key} style={styles.block}>
              <Text selectable style={styles.paragraph}>
                {renderTextRuns(block.runs, key)}
              </Text>
            </View>
          );
        }

        if (block.type === 'bullet-list' || block.type === 'numbered-list') {
          return (
            <View key={key} style={styles.list}>
              {block.items.map((item, j) => (
                <View key={`${key}-${j}`} style={styles.listItem}>
                  <View style={styles.listRow}>
                    <Text style={[styles.bullet, { color: textColor }]}>
                      {block.type === 'bullet-list' ? '•' : `${j + 1}.`}
                    </Text>
                    <Text selectable style={styles.listText}>
                      {renderTextRuns(item, `${key}-${j}`)}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          );
        }

        // code-block
        return (
          <View key={key} style={[styles.codeBlock, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Text selectable style={[styles.codeBlockText, { color: colors.ink, fontFamily: Fonts.mono }]}>
              {block.code}
            </Text>
          </View>
        );
      })}
      {footer}
      {renderSourceChips()}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    marginBottom: Spacing.md,
  },
  heading: {
    fontWeight: '700',
    marginTop: Spacing.xs,
  },
  h1: { fontSize: 20, lineHeight: 27 },
  h2: { fontSize: 18, lineHeight: 25 },
  h3: { fontSize: 16, lineHeight: 23 },
  paragraph: {
    fontSize: 16,
    lineHeight: 24,
  },
  list: {
    marginBottom: Spacing.md,
    gap: Spacing.md,
  },
  listItem: {
    gap: 2,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.xs,
  },
  bullet: {
    width: 20,
    fontSize: 16,
    lineHeight: 24,
  },
  listText: {
    flex: 1,
    fontSize: 16,
    lineHeight: 24,
  },
  sourcesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  inlineCode: {
    fontSize: 14,
  },
  sourceChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    marginTop: 6,
    maxWidth: '100%',
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  sourceChipPressed: {
    opacity: 0.7,
  },
  sourceChipText: {
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  codeBlock: {
    borderWidth: 1,
    borderRadius: Radii.sm,
    padding: Spacing.sm,
    marginBottom: Spacing.md,
  },
  codeBlockText: {
    fontSize: 13,
    lineHeight: 19,
  },
});
