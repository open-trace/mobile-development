import { FlashList } from '@shopify/flash-list';
import * as WebBrowser from 'expo-web-browser';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';

import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { ChatDrawer } from '@/components/chat/ChatDrawer';
import { Composer } from '@/components/chat/Composer';
import { CitationSheet } from '@/components/chat/CitationSheet';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { MessageBubble } from '@/components/chat/MessageBubble';
import { PerspectiveCards } from '@/components/chat/PerspectiveCards';
import { PerspectiveSuggestions } from '@/components/chat/PerspectiveSuggestions';
import { ThinkingBubble } from '@/components/chat/ThinkingBubble';
import { UsageMeterBar } from '@/components/chat/UsageMeterBar';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useChatThread } from '@/hooks/use-chat-thread';
import { usePerspectiveAccess } from '@/hooks/use-perspective-access';
import { useThemeToggle } from '@/hooks/use-theme-toggle';
import { describeError, isAiServiceError, isCreditLimitError } from '@/lib/api/errorMessages';
import { getArtifactDownloadLink, sendMessage as sendChatMessage, submitFeedback } from '@/lib/api/chats';
import { useSession } from '@/lib/auth/SessionContext';
import type { ChatMessage, ChatWithMessages, Perspective, UsageInfo } from '@/lib/types/api';

export default function ChatThreadScreen() {
  const { id, streamId } = useLocalSearchParams<{ id: string; streamId?: string }>();
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const { scheme: themeScheme, toggle: toggleTheme } = useThemeToggle();
  const { user } = useSession();
  const { isNew, chatQuery, createMutation, sendMutation } = useChatThread(id);
  const { lockedPerspective } = usePerspectiveAccess();
  const queryClient = useQueryClient();

  const [perspective, setPerspective] = useState<Perspective | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [usage, setUsage] = useState<UsageInfo | null>(null);
  const [creditsExhausted, setCreditsExhausted] = useState(false);
  const [citationMessage, setCitationMessage] = useState<ChatMessage | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pendingUserMessage, setPendingUserMessage] = useState<ChatMessage | null>(null);
  // Seeded from the `streamId` param (not just component state) because creating a chat's first
  // message navigates from id="new" to the real id via router.replace — a distinct navigation
  // entry for the same route, which remounts this screen and would otherwise drop whatever
  // streamingMessageId was set right before the replace, silently killing the reveal animation
  // for every conversation's first reply.
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(streamId ?? null);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  // AI_RATE_LIMITED cooldown, stored as a deadline so it stays right if the app is backgrounded.
  const [retryDeadline, setRetryDeadline] = useState<number | null>(null);
  const [retrySeconds, setRetrySeconds] = useState(0);
  const coolingDown = retrySeconds > 0;

  const serverMessages = chatQuery.data?.messages ?? [];
  const messages = isNew ? (pendingUserMessage ? [pendingUserMessage] : []) : serverMessages;
  const showGreeting = isNew && !pendingUserMessage;
  const firstName = user?.name?.split(' ')[0] ?? 'there';
  const sending = createMutation.isPending || sendMutation.isPending || !!regeneratingId;

  // Existing chats never show the category picker (CLAUDE.md-style ask: only new chats do) —
  // reuse whatever perspective the conversation was already using.
  useEffect(() => {
    if (isNew || perspective) return;
    const fromHistory =
      chatQuery.data?.perspective ?? [...serverMessages].reverse().find((m) => m.perspective)?.perspective ?? null;
    if (fromHistory) setPerspective(fromHistory);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNew, chatQuery.data]);

  useEffect(() => {
    if (retryDeadline === null) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((retryDeadline - Date.now()) / 1000));
      setRetrySeconds(left);
      if (left === 0) {
        setRetryDeadline(null);
        setError(null); // the rate-limit banner is no longer true
      }
    };
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [retryDeadline]);

  // Puts a failed question back in the composer (CLAUDE.md §8), unless the user has
  // already started typing something new while the request was in flight.
  const restoreDraft = (text: string) => setDraft((current) => (current.trim() ? current : text));

  const handleSend = async () => {
    const text = draft.trim();
    if (!text || sending || coolingDown) return;
    setError(null);
    if (!perspective) {
      setError('Choose a perspective before sending.');
      return;
    }

    if (isNew) {
      const localMessage: ChatMessage = {
        id: `local-${Date.now()}`,
        chatId: 'new',
        role: 'user',
        content: text,
        perspective,
        metadata: null,
        createdAt: new Date().toISOString(),
      };
      setPendingUserMessage(localMessage);
      setDraft('');
      try {
        const result = await createMutation.mutateAsync({ message: text, perspective });
        if (!result.chat?.id) {
          setError('Something went wrong starting this chat — please try again.');
          setPendingUserMessage(null);
          return;
        }
        if (result.usage) setUsage(result.usage);
        const seeded: ChatMessage[] = [{ ...localMessage, chatId: result.chat.id }];
        if (result.message) {
          seeded.push(result.message);
          setStreamingMessageId(result.message.id);
        }
        queryClient.setQueryData<ChatWithMessages>(['chat', result.chat.id], { ...result.chat, messages: seeded });
        router.replace({
          pathname: '/chat/[id]',
          params: { id: result.chat.id, ...(result.message ? { streamId: result.message.id } : {}) },
        });
      } catch (err) {
        setPendingUserMessage(null);
        restoreDraft(text);
        handleSendError(err);
      }
      return;
    }

    setDraft('');
    try {
      const result = await sendMutation.mutateAsync({ message: text, perspective });
      if (result.usage) setUsage(result.usage);
      if (result.message) setStreamingMessageId(result.message.id);
    } catch (err) {
      restoreDraft(text);
      handleSendError(err);
    }
  };

  const handleSendError = (err: unknown) => {
    if (isAiServiceError(err)) {
      // Not charged and not the monthly limit: show the server's message and let them retry.
      if (err.code === 'AI_RATE_LIMITED' && err.retryAfter && err.retryAfter > 0) {
        setRetryDeadline(Date.now() + err.retryAfter * 1000);
      }
    } else if (isCreditLimitError(err)) {
      if (err.usage) setUsage(err.usage);
      setCreditsExhausted(true);
    }
    setError(describeError(err));
  };

  const handleFeedback = async (messageId: string, feedback: { score: 0 | 1 }) => {
    const result = await submitFeedback(messageId, feedback);
    queryClient.setQueryData<ChatWithMessages>(['chat', id], (current) =>
      current
        ? {
            ...current,
            messages: current.messages.map((message) =>
              message.id === messageId ? { ...message, metadata: { ...message.metadata!, feedback: result.feedback } } : message
            ),
          }
        : current
    );
  };

  const handleDownloadArtifact = async (messageId: string, artifactId: string) => {
    try {
      const { url } = await getArtifactDownloadLink(messageId, artifactId);
      await WebBrowser.openBrowserAsync(url);
    } catch (err) {
      setError(describeError(err));
    }
  };

  // Re-sends the question that produced `assistantMessage` and swaps its answer in place. Goes
  // through the same POST /chats/:id/messages call a normal send does (there's no dedicated
  // "regenerate" endpoint), so it costs usage credits again and the backend really does store a
  // second user+assistant pair — reloading the chat later will show both attempts. This only
  // keeps the current session's view tidy by replacing the old answer instead of appending it.
  const handleRegenerate = async (assistantMessage: ChatMessage) => {
    if (regeneratingId) return;
    const idx = serverMessages.findIndex((m) => m.id === assistantMessage.id);
    const userMessage = idx > 0 ? serverMessages[idx - 1] : undefined;
    if (!userMessage || userMessage.role !== 'user') return;

    setError(null);
    setRegeneratingId(assistantMessage.id);
    try {
      const result = await sendChatMessage(id, {
        message: userMessage.content,
        perspective: userMessage.perspective ?? perspective ?? undefined,
      });
      if (result.usage) setUsage(result.usage);
      if (result.message) {
        const newMessage = result.message;
        setStreamingMessageId(newMessage.id);
        queryClient.setQueryData<ChatWithMessages>(['chat', id], (current) =>
          current
            ? { ...current, messages: current.messages.map((m) => (m.id === assistantMessage.id ? newMessage : m)) }
            : current
        );
      }
    } catch (err) {
      handleSendError(err);
    } finally {
      setRegeneratingId(null);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.paper }]}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open chat menu"
          onPress={() => setDrawerOpen(true)}
          hitSlop={8}
          style={styles.headerButton}
        >
          <IconSymbol name="line.3.horizontal" size={24} color={colors.ink} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.ink, fontFamily: Fonts.display }]}>Ask ADZA</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={themeScheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          onPress={toggleTheme}
          hitSlop={8}
          style={styles.headerButton}
        >
          <IconSymbol name={themeScheme === 'dark' ? 'sun.max.fill' : 'moon.fill'} size={22} color={colors.ink} />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 56 : 0}
      >
        {!showGreeting && usage ? (
          <View style={styles.subHeader}>
            <UsageMeterBar usage={usage} />
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBanner}>
            <Banner tone="error">{error}</Banner>
            {creditsExhausted ? (
              <Button label="See plans" variant="outline" onPress={() => router.push('/settings')} style={styles.upgradeButton} />
            ) : null}
          </View>
        ) : null}

        {showGreeting && !perspective ? (
          <ScrollView contentContainerStyle={styles.greetingContent} keyboardShouldPersistTaps="handled">
            <Text style={[styles.greeting, { color: colors.ink, fontFamily: Fonts.display }]}>
              Hi {firstName}, how can I help you today?
            </Text>
            <PerspectiveCards value={perspective} onChange={setPerspective} />
          </ScrollView>
        ) : showGreeting && perspective ? (
          <ScrollView contentContainerStyle={styles.greetingContent} keyboardShouldPersistTaps="handled">
            <PerspectiveSuggestions
              perspective={perspective}
              onSelectQuestion={setDraft}
              onChangePerspective={lockedPerspective ? undefined : () => setPerspective(null)}
            />
          </ScrollView>
        ) : !isNew && chatQuery.isPending ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color={colors.field} accessibilityLabel="Loading chat" />
          </View>
        ) : !isNew && chatQuery.isError ? (
          <View style={styles.centered}>
            <Banner tone="error">{describeError(chatQuery.error)}</Banner>
            <Button label="Try again" variant="outline" onPress={() => chatQuery.refetch()} style={styles.upgradeButton} />
          </View>
        ) : (
          <FlashList
            data={messages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            renderItem={({ item, index }) => {
              const isLastAssistantReply =
                !isNew && item.role === 'assistant' && index === messages.length - 1 && !sendMutation.isPending;
              return (
                <MessageBubble
                  message={item}
                  onOpenCitations={() => setCitationMessage(item)}
                  animate={item.id === streamingMessageId}
                  onRegenerate={isLastAssistantReply && !coolingDown ? () => handleRegenerate(item) : undefined}
                  regenerating={regeneratingId === item.id}
                  onFeedback={item.role === 'assistant' ? handleFeedback : undefined}
                  onDownloadArtifact={item.role === 'assistant' ? handleDownloadArtifact : undefined}
                />
              );
            }}
            ListFooterComponent={sending ? <ThinkingBubble /> : null}
          />
        )}

        <Composer
          value={draft}
          onChangeText={setDraft}
          onSend={handleSend}
          sending={sending}
          disabled={creditsExhausted}
          cooldownSeconds={retrySeconds}
        />
      </KeyboardAvoidingView>

      <CitationSheet
        visible={!!citationMessage}
        citations={citationMessage?.metadata?.citations ?? []}
        onClose={() => setCitationMessage(null)}
      />

      <ChatDrawer visible={drawerOpen} onClose={() => setDrawerOpen(false)} currentChatId={isNew ? undefined : id} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  headerButton: {
    minHeight: 44,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  subHeader: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  errorBanner: {
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  upgradeButton: {
    marginTop: Spacing.sm,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  listContent: {
    padding: Spacing.lg,
  },
  greetingContent: {
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
    gap: Spacing.xl,
  },
  greeting: {
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 36,
    textAlign: 'center',
  },
});
