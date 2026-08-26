import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { CitationSheet } from '@/components/chat/CitationSheet';
import { MessageBubble } from '@/components/chat/MessageBubble';
import { Banner } from '@/components/ui/Banner';
import { Screen } from '@/components/ui/Screen';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getSharedChat } from '@/lib/api/chats';
import { describeError } from '@/lib/api/errorMessages';
import type { ChatMessage } from '@/lib/types/api';

export default function SharedChatScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const [citationMessage, setCitationMessage] = useState<ChatMessage | null>(null);

  const query = useQuery({
    queryKey: ['share', token],
    queryFn: () => getSharedChat(token),
  });

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: query.data?.title || 'Shared chat' }} />
      <Text style={[styles.title, { color: colors.ink, fontFamily: Fonts.display }]}>
        {query.data?.title || 'Shared chat'}
      </Text>
      <Text style={[styles.subtitle, { color: colors.icon }]}>
        A read-only, shared OpenTrace conversation.
      </Text>

      {query.isPending ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.field} accessibilityLabel="Loading shared chat" />
        </View>
      ) : query.isError ? (
        <Banner tone="error">{describeError(query.error)}</Banner>
      ) : (
        <View style={styles.messages}>
          {(query.data?.messages ?? []).map((message) => (
            <MessageBubble key={message.id} message={message} onOpenCitations={() => setCitationMessage(message)} />
          ))}
        </View>
      )}

      <CitationSheet
        visible={!!citationMessage}
        citations={citationMessage?.metadata?.citations ?? []}
        onClose={() => setCitationMessage(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 24,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 14,
    marginTop: Spacing.xs,
    marginBottom: Spacing.lg,
  },
  centered: {
    alignItems: 'center',
    paddingTop: Spacing.xxl,
  },
  messages: {
    gap: Spacing.sm,
  },
});
