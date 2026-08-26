import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Modal, Pressable, Share, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { TextField } from '@/components/ui/TextField';
import { Colors, Radii, Spacing } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useArchiveChat, useDeleteChat, useRenameChat, useShareChat, useUnarchiveChat } from '@/hooks/use-chats';
import type { Chat } from '@/lib/types/api';
import { describeError } from '@/lib/api/errorMessages';

interface ChatListItemProps {
  chat: Chat;
  includeArchived: boolean;
  /** Overrides the default router.push navigation — used by ChatDrawer to replace + close instead. */
  onPress?: () => void;
  /** Highlights this row as the currently open chat (used by ChatDrawer). */
  active?: boolean;
}

export function ChatListItem({ chat, includeArchived, onPress, active }: ChatListItemProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const colors = Colors[colorScheme];
  const [renaming, setRenaming] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [title, setTitle] = useState(chat.title);

  const renameMutation = useRenameChat(includeArchived);
  const archiveMutation = useArchiveChat(includeArchived);
  const unarchiveMutation = useUnarchiveChat(includeArchived);
  const deleteMutation = useDeleteChat(includeArchived);
  const shareMutation = useShareChat();

  const closeMenu = () => setMenuOpen(false);

  const confirmDelete = () => {
    closeMenu();
    Alert.alert('Delete chat?', `"${chat.title}" will be permanently deleted.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteMutation.mutate({ chatId: chat.id }) },
    ]);
  };

  const handleShare = async () => {
    closeMenu();
    try {
      const { shareLink } = await shareMutation.mutateAsync(chat.id);
      await Share.share({ message: shareLink, url: shareLink });
    } catch (error) {
      Alert.alert('Couldn’t share', describeError(error));
    }
  };

  const handleArchiveToggle = () => {
    closeMenu();
    if (chat.archived) {
      unarchiveMutation.mutate({ chatId: chat.id });
    } else {
      archiveMutation.mutate({ chatId: chat.id });
    }
  };

  const startRename = () => {
    closeMenu();
    setTitle(chat.title);
    setRenaming(true);
  };

  const saveTitle = () => {
    const trimmed = title.trim();
    if (trimmed && trimmed !== chat.title) {
      renameMutation.mutate({ chatId: chat.id, title: trimmed });
    }
    setRenaming(false);
  };

  if (renaming) {
    return (
      <View style={[styles.row, { borderColor: colors.border, backgroundColor: colors.paperMuted }]}>
        <TextField label="Rename chat" value={title} onChangeText={setTitle} onSubmitEditing={saveTitle} autoFocus />
        <View style={styles.renameActions}>
          <Button label="Cancel" variant="outline" onPress={() => { setTitle(chat.title); setRenaming(false); }} />
          <Button label="Save" onPress={saveTitle} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.row, { backgroundColor: active ? colors.paperMuted : 'transparent' }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        style={styles.rowMain}
        onPress={onPress ?? (() => router.push({ pathname: '/chat/[id]', params: { id: chat.id } }))}
      >
        <Text style={[styles.title, { color: colors.ink }]} numberOfLines={1}>
          {chat.title || 'Untitled chat'}
        </Text>
        {chat.lastMessagePreview ? (
          <Text style={[styles.preview, { color: colors.icon }]} numberOfLines={1}>
            {chat.lastMessagePreview}
          </Text>
        ) : null}
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Chat options"
        onPress={() => setMenuOpen(true)}
        style={styles.moreButton}
        hitSlop={8}
      >
        <IconSymbol name="ellipsis" size={20} color={colors.icon} />
      </Pressable>

      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={closeMenu}>
        <Pressable style={styles.menuBackdrop} onPress={closeMenu} accessibilityRole="button" accessibilityLabel="Close menu" />
        <View style={[styles.menuSheet, { backgroundColor: colors.paper, borderColor: colors.border }]}>
          <Text style={[styles.menuTitle, { color: colors.icon }]} numberOfLines={1}>
            {chat.title || 'Untitled chat'}
          </Text>

          <Pressable accessibilityRole="button" style={styles.menuItem} onPress={startRename}>
            <IconSymbol name="pencil" size={20} color={colors.ink} />
            <Text style={[styles.menuItemLabel, { color: colors.ink }]}>Rename</Text>
          </Pressable>

          <Pressable accessibilityRole="button" style={styles.menuItem} onPress={handleShare}>
            <IconSymbol name="square.and.arrow.up" size={20} color={colors.ink} />
            <Text style={[styles.menuItemLabel, { color: colors.ink }]}>Share</Text>
          </Pressable>

          <Pressable accessibilityRole="button" style={styles.menuItem} onPress={handleArchiveToggle}>
            <IconSymbol name="archivebox" size={20} color={colors.ink} />
            <Text style={[styles.menuItemLabel, { color: colors.ink }]}>{chat.archived ? 'Unarchive' : 'Archive'}</Text>
          </Pressable>

          <Pressable accessibilityRole="button" style={styles.menuItem} onPress={confirmDelete}>
            <IconSymbol name="trash" size={20} color={colors.signal} />
            <Text style={[styles.menuItemLabel, { color: colors.signal }]}>Delete</Text>
          </Pressable>

          <Pressable accessibilityRole="button" style={styles.menuCancel} onPress={closeMenu}>
            <Text style={[styles.menuCancelLabel, { color: colors.icon }]}>Cancel</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radii.md,
    paddingVertical: 2,
    paddingHorizontal: Spacing.sm,
    marginBottom: 2,
    gap: Spacing.xs,
  },
  rowMain: {
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  preview: {
    fontSize: 14,
    marginTop: 2,
  },
  moreButton: {
    minHeight: 44,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  renameActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    justifyContent: 'flex-end',
  },
  menuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  menuSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopWidth: 1,
    borderTopLeftRadius: Radii.lg,
    borderTopRightRadius: Radii.lg,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  menuTitle: {
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 52,
  },
  menuItemLabel: {
    fontSize: 17,
    fontWeight: '600',
  },
  menuCancel: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.sm,
  },
  menuCancelLabel: {
    fontSize: 16,
    fontWeight: '700',
  },
});
