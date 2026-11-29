import * as Clipboard from 'expo-clipboard';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { MarkdownText } from '@/components/chat/MarkdownText';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors, Radii, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import type { ChatMessage, MessageFeedback } from '@/lib/types/api';

const WORD_REVEAL_MS = 40;
const COPIED_RESET_MS = 1500;

interface MessageBubbleProps {
  message: ChatMessage;
  onOpenCitations: () => void;
  /** Reveals the assistant's reply word-by-word (GPT-style) instead of all at once. */
  animate?: boolean;
  /** Present only for the most recent assistant reply — re-asks the question that produced it. */
  onRegenerate?: () => void;
  /** True while a regenerate request for this message is in flight. */
  regenerating?: boolean;
  onFeedback?: (messageId: string, feedback: { score: 0 | 1 }) => Promise<void>;
  onDownloadArtifact?: (messageId: string, artifactId: string) => Promise<void>;
}

export function MessageBubble({
  message,
  onOpenCitations,
  animate,
  onRegenerate,
  regenerating,
  onFeedback,
  onDownloadArtifact,
}: MessageBubbleProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const isUser = message.role === 'user';
  const citations = message.metadata?.citations ?? [];
  const confidence = message.metadata?.acf;
  const artifacts = message.metadata?.artifacts ?? [];
  const textColor = isUser ? '#fff' : colors.ink;

  const words = (message.content ?? '').split(' ');
  const [revealCount, setRevealCount] = useState(animate ? 0 : words.length);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<MessageFeedback | null>(message.metadata?.feedback ?? null);
  const [feedbackPending, setFeedbackPending] = useState(false);
  const copiedTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // One download at a time, so a double tap doesn't request two signed links.
  const handleDownload = async (artifactId: string) => {
    if (!onDownloadArtifact || downloadingId) return;
    setDownloadingId(artifactId);
    try {
      await onDownloadArtifact(message.id, artifactId);
    } finally {
      setDownloadingId(null);
    }
  };

  useEffect(() => {
    return () => {
      if (copiedTimeoutRef.current) clearTimeout(copiedTimeoutRef.current);
    };
  }, []);

  const handleCopy = async () => {
    await Clipboard.setStringAsync(message.content);
    setCopied(true);
    if (copiedTimeoutRef.current) clearTimeout(copiedTimeoutRef.current);
    copiedTimeoutRef.current = setTimeout(() => setCopied(false), COPIED_RESET_MS);
  };

  const handleFeedback = async (score: 0 | 1) => {
    if (!onFeedback || feedbackPending) return;
    setFeedbackPending(true);
    try {
      await onFeedback(message.id, { score });
      setFeedback({ score });
    } finally {
      setFeedbackPending(false);
    }
  };

  useEffect(() => {
    if (!animate) {
      setRevealCount(words.length);
      return;
    }

    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (cancelled) return;
      if (reduceMotion) {
        setRevealCount(words.length);
        return;
      }
      let i = 0;
      const step = () => {
        if (cancelled) return;
        i += 1;
        setRevealCount(i);
        if (i < words.length) timeoutRef.current = setTimeout(step, WORD_REVEAL_MS);
      };
      step();
    });

    return () => {
      cancelled = true;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animate, message.content]);

  const fullyRevealed = revealCount >= words.length;
  const displayedContent = fullyRevealed ? message.content : words.slice(0, revealCount).join(' ');

  return (
    <View style={[styles.wrapper, { alignItems: isUser ? 'flex-end' : 'flex-start' }]}>
      <View
        style={[
          styles.bubble,
          isUser
            ? { backgroundColor: colors.field, alignSelf: 'flex-end' }
            : { backgroundColor: colors.paperMuted, borderWidth: 1, borderColor: colors.border, alignSelf: 'flex-start' },
        ]}
        accessibilityLabel={`${isUser ? 'You' : 'Assistant'}: ${message.content}`}
      >
        {!isUser && fullyRevealed ? (
          <MarkdownText
            content={message.content}
            citations={citations}
            textColor={textColor}
            onOpenCitations={onOpenCitations}
            footer={
              confidence ? (
                <View style={[styles.confidenceBadge, { backgroundColor: colors.field }]}>
                  <View style={styles.confidenceDot} />
                  <Text style={styles.confidenceText}>Confidence: {confidence.bandLabel}</Text>
                </View>
              ) : null
            }
          />
        ) : (
          <Text selectable style={[styles.text, { color: textColor }]}>
            {displayedContent}
          </Text>
        )}
      </View>

      {fullyRevealed ? (
        <View style={styles.actionsRow}>
          <Pressable
            onPress={handleCopy}
            accessibilityRole="button"
            accessibilityLabel={copied ? 'Copied to clipboard' : isUser ? 'Copy your question' : 'Copy response'}
            hitSlop={8}
            style={styles.actionButton}
          >
            <IconSymbol name={copied ? 'checkmark' : 'doc.on.doc'} size={14} color={colors.icon} />
            <Text style={[styles.actionLabel, { color: colors.icon }]}>{copied ? 'Copied' : 'Copy'}</Text>
          </Pressable>

          {onRegenerate ? (
            <Pressable
              onPress={onRegenerate}
              disabled={regenerating}
              accessibilityRole="button"
              accessibilityLabel="Regenerate response"
              hitSlop={8}
              style={[styles.actionButton, regenerating && styles.actionButtonDisabled]}
            >
              <IconSymbol name="arrow.clockwise" size={14} color={colors.icon} />
              <Text style={[styles.actionLabel, { color: colors.icon }]}>
                {regenerating ? 'Regenerating…' : 'Regenerate'}
              </Text>
            </Pressable>
          ) : null}

          {onFeedback && !isUser ? (
            <>
              <Pressable
                onPress={() => handleFeedback(1)}
                disabled={feedbackPending}
                accessibilityRole="button"
                accessibilityLabel="Helpful response"
                hitSlop={8}
                style={styles.actionButton}
              >
                <IconSymbol name="hand.thumbsup" size={14} color={feedback?.score === 1 ? colors.field : colors.icon} />
              </Pressable>
              <Pressable
                onPress={() => handleFeedback(0)}
                disabled={feedbackPending}
                accessibilityRole="button"
                accessibilityLabel="Unhelpful response"
                hitSlop={8}
                style={styles.actionButton}
              >
                <IconSymbol name="hand.thumbsdown" size={14} color={feedback?.score === 0 ? colors.field : colors.icon} />
              </Pressable>
            </>
          ) : null}
        </View>
      ) : null}

      {!isUser && onDownloadArtifact && artifacts.length > 0 ? (
        <View style={styles.artifacts}>
          {artifacts.map((artifact) => (
            <Pressable
              key={artifact.id}
              onPress={() => handleDownload(artifact.id)}
              disabled={!!downloadingId}
              accessibilityRole="button"
              accessibilityLabel={`Download ${artifact.filename}`}
              accessibilityState={{ busy: downloadingId === artifact.id }}
              style={[styles.artifactButton, { borderColor: colors.border }]}
            >
              {downloadingId === artifact.id ? (
                <ActivityIndicator size="small" color={colors.field} />
              ) : (
                <IconSymbol name="arrow.down.circle" size={15} color={colors.field} />
              )}
              <Text style={[styles.artifactLabel, { color: colors.field }]}>
                {artifact.filename}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: Spacing.md,
  },
  bubble: {
    borderRadius: Radii.lg,
    padding: Spacing.md,
    maxWidth: '88%',
  },
  text: {
    fontSize: 16,
    lineHeight: 23,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
    paddingHorizontal: Spacing.xs,
  },
  actionButtonDisabled: {
    opacity: 0.5,
  },
  actionLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  confidenceBadge: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: Radii.pill,
    flexDirection: 'row',
    gap: 5,
    marginTop: 2,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
  },
  confidenceDot: {
    backgroundColor: '#B9E7A2',
    borderRadius: Radii.pill,
    height: 6,
    width: 6,
  },
  confidenceText: {
    color: '#B9E7A2',
    fontSize: 12,
    fontWeight: '700',
  },
  artifacts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    marginTop: Spacing.xs,
  },
  artifactButton: {
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radii.sm,
    flexDirection: 'row',
    gap: 4,
    minHeight: 44,
    paddingHorizontal: Spacing.sm,
  },
  artifactLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
});
