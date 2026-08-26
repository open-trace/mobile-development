import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import * as chatsApi from '@/lib/api/chats';
import type { Chat } from '@/lib/types/api';

function chatsKey(includeArchived: boolean) {
  return ['chats', includeArchived] as const;
}

export function useChatList(includeArchived: boolean) {
  return useQuery({
    queryKey: chatsKey(includeArchived),
    queryFn: () => chatsApi.listChats(includeArchived),
  });
}

function useOptimisticChatsMutation<TVars>(
  includeArchived: boolean,
  mutationFn: (vars: TVars) => Promise<unknown>,
  updater: (chats: Chat[], vars: TVars) => Chat[]
) {
  const queryClient = useQueryClient();
  const key = chatsKey(includeArchived);

  return useMutation({
    mutationFn,
    onMutate: async (vars: TVars) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<{ chats: Chat[] }>(key);
      if (previous) {
        queryClient.setQueryData(key, { chats: updater(previous.chats, vars) });
      }
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['chats'] });
    },
  });
}

export function useRenameChat(includeArchived: boolean) {
  return useOptimisticChatsMutation<{ chatId: string; title: string }>(
    includeArchived,
    ({ chatId, title }) => chatsApi.renameChat(chatId, title),
    (chats, { chatId, title }) => chats.map((c) => (c.id === chatId ? { ...c, title } : c))
  );
}

export function useArchiveChat(includeArchived: boolean) {
  return useOptimisticChatsMutation<{ chatId: string }>(
    includeArchived,
    ({ chatId }) => chatsApi.archiveChat(chatId),
    (chats, { chatId }) =>
      includeArchived
        ? chats.map((c) => (c.id === chatId ? { ...c, archived: true } : c))
        : chats.filter((c) => c.id !== chatId)
  );
}

export function useUnarchiveChat(includeArchived: boolean) {
  return useOptimisticChatsMutation<{ chatId: string }>(
    includeArchived,
    ({ chatId }) => chatsApi.unarchiveChat(chatId),
    (chats, { chatId }) =>
      includeArchived ? chats.map((c) => (c.id === chatId ? { ...c, archived: false } : c)) : chats
  );
}

export function useDeleteChat(includeArchived: boolean) {
  return useOptimisticChatsMutation<{ chatId: string }>(
    includeArchived,
    ({ chatId }) => chatsApi.deleteChat(chatId),
    (chats, { chatId }) => chats.filter((c) => c.id !== chatId)
  );
}

export function useShareChat() {
  return useMutation({
    mutationFn: (chatId: string) => chatsApi.shareChat(chatId),
  });
}
