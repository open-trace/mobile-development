import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Dimensions,
  Modal,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Banner } from '@/components/ui/Banner';
import { ChatListItem } from '@/components/chat/ChatListItem';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors, Fonts, Radii, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useChatList } from '@/hooks/use-chats';
import { describeError } from '@/lib/api/errorMessages';
import { groupChatsByDate } from '@/lib/chat/groupChatsByDate';
import type { Chat } from '@/lib/types/api';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const DRAWER_WIDTH = Math.min(320, Dimensions.get('window').width * 0.84);

interface ChatDrawerProps {
  visible: boolean;
  onClose: () => void;
  currentChatId?: string;
}

/** ChatGPT/Claude-style sidebar: switch to a previous chat, start a new one, or reach Settings. */
export function ChatDrawer({ visible, onClose, currentChatId }: ChatDrawerProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const insets = useSafeAreaInsets();
  const [showArchived, setShowArchived] = useState(false);
  const chatsQuery = useChatList(showArchived);
  const translateX = useRef(new Animated.Value(-DRAWER_WIDTH)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
  }, []);

  useEffect(() => {
    if (!visible) return;
    setShowArchived(false);
    Animated.timing(translateX, {
      toValue: 0,
      duration: reduceMotion ? 0 : 220,
      useNativeDriver: true,
    }).start();
  }, [visible, reduceMotion, translateX]);

  const handleClose = () => {
    Animated.timing(translateX, {
      toValue: -DRAWER_WIDTH,
      duration: reduceMotion ? 0 : 180,
      useNativeDriver: true,
    }).start(() => onClose());
  };

  const goToChat = (chat: Chat) => {
    if (chat.id !== currentChatId) {
      router.replace({ pathname: '/chat/[id]', params: { id: chat.id } });
    }
    handleClose();
  };

  const startNewChat = () => {
    if (currentChatId !== 'new') {
      router.replace({ pathname: '/chat/[id]', params: { id: 'new' } });
    }
    handleClose();
  };

  const goToSettings = () => {
    handleClose();
    router.push('/settings');
  };

  const chats = (chatsQuery.data?.chats ?? []).filter((c) => c.archived === showArchived);
  const sections = groupChatsByDate(chats);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={styles.container}>
        <Pressable style={styles.backdrop} onPress={handleClose} accessibilityRole="button" accessibilityLabel="Close menu" />
        <Animated.View
          style={[
            styles.drawer,
            {
              backgroundColor: colors.paper,
              borderRightColor: colors.border,
              bottom: insets.bottom,
              paddingTop: Math.max(Spacing.xxl, insets.top + Spacing.sm),
              transform: [{ translateX }],
            },
          ]}
        >
          <View style={styles.header}>
            <Text style={[styles.heading, { color: colors.ink, fontFamily: Fonts.display }]}>Chats</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close menu" onPress={handleClose} hitSlop={8} style={styles.iconButton}>
              <IconSymbol name="xmark" size={22} color={colors.icon} />
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Start a new chat"
            onPress={startNewChat}
            style={[styles.newChat, { backgroundColor: colors.field }]}
          >
            <IconSymbol name="plus" size={20} color="#fff" />
            <Text style={styles.newChatLabel}>New chat</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={showArchived ? 'Show active chats' : 'Show archived chats'}
            onPress={() => setShowArchived((v) => !v)}
            style={styles.archiveToggle}
          >
            <Text style={[styles.archiveToggleLabel, { color: colors.ledger }]}>
              {showArchived ? 'Back to active chats' : 'Show archived chats'}
            </Text>
          </Pressable>

          {chatsQuery.isPending ? (
            <View style={styles.centered}>
              <ActivityIndicator size="small" color={colors.field} accessibilityLabel="Loading chats" />
            </View>
          ) : chatsQuery.isError ? (
            <View style={styles.centered}>
              <Banner tone="error">{describeError(chatsQuery.error)}</Banner>
            </View>
          ) : (
            <SectionList
              style={styles.flatList}
              sections={sections}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.list}
              stickySectionHeadersEnabled={false}
              ListEmptyComponent={
                <Text style={[styles.empty, { color: colors.icon }]}>
                  {showArchived ? 'No archived chats.' : 'No previous chats yet.'}
                </Text>
              }
              renderSectionHeader={({ section }) => (
                <Text accessibilityRole="header" style={[styles.sectionHeader, { color: colors.icon }]}>
                  {section.title}
                </Text>
              )}
              renderItem={({ item }) => (
                <ChatListItem
                  chat={item}
                  includeArchived={showArchived}
                  active={item.id === currentChatId}
                  onPress={() => goToChat(item)}
                />
              )}
            />
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Settings"
            onPress={goToSettings}
            style={[styles.settingsRow, { borderTopColor: colors.border }]}
          >
            <IconSymbol name="gearshape.fill" size={20} color={colors.ink} />
            <Text style={[styles.settingsLabel, { color: colors.ink }]}>Settings</Text>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    flexDirection: 'row',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  drawer: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: DRAWER_WIDTH,
    borderRightWidth: 1,
    paddingTop: Spacing.xxl,
    paddingHorizontal: Spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.lg,
  },
  heading: {
    fontSize: 22,
    fontWeight: '700',
  },
  iconButton: {
    minHeight: 44,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newChat: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    minHeight: 48,
    borderRadius: Radii.md,
    marginBottom: Spacing.sm,
  },
  newChatLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
  archiveToggle: {
    minHeight: 36,
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  archiveToggleLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  flatList: {
    flex: 1,
  },
  list: {
    paddingBottom: Spacing.xl,
  },
  centered: {
    paddingTop: Spacing.lg,
  },
  empty: {
    fontSize: 14,
    paddingTop: Spacing.md,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    paddingTop: Spacing.sm,
    paddingBottom: 2,
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: 52,
    borderTopWidth: 1,
    paddingBottom: Spacing.lg,
  },
  settingsLabel: {
    fontSize: 16,
    fontWeight: '600',
  },
});
