import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import * as chatsApi from '@/lib/api/chats';
import type { ChatMessage, ChatWithMessages, Perspective } from '@/lib/types/api';

export function useChatThread(chatId: string) {
  const queryClient = useQueryClient();
  const isNew = chatId === 'new';
  const key = ['chat', chatId] as const;

  const chatQuery = useQuery({
    queryKey: key,
    queryFn: () => chatsApi.getChat(chatId),
    enabled: !isNew,
  });

  const createMutation = useMutation({
    mutationFn: (vars: { message: string; perspective: Perspective }) => chatsApi.createChat(vars),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chats'] });
    },
  });

  const sendMutation = useMutation({
    mutationFn: (vars: { message: string; perspective?: Perspective }) => chatsApi.sendMessage(chatId, vars),
    onMutate: async (vars) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<ChatWithMessages>(key);
      const optimisticId = `optimistic-${Date.now()}`;
      const optimisticMessage: ChatMessage = {
        id: optimisticId,
        chatId,
        role: 'user',
        content: vars.message,
        perspective: vars.perspective ?? null,
        metadata: null,
        createdAt: new Date().toISOString(),
      };
      if (previous) {
        queryClient.setQueryData<ChatWithMessages>(key, {
          ...previous,
          messages: [...previous.messages, optimisticMessage],
        });
      }
      return { previous, optimisticId };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSuccess: (data) => {
      if (data.message) {
        const confirmedMessage = data.message;
        queryClient.setQueryData<ChatWithMessages | undefined>(key, (current) =>
          current ? { ...current, messages: [...current.messages, confirmedMessage] } : current
        );
      }
      queryClient.invalidateQueries({ queryKey: ['chats'] });
    },
  });

  return { isNew, chatQuery, createMutation, sendMutation };
}
