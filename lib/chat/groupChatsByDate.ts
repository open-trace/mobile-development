import type { Chat } from '@/lib/types/api';

export interface ChatSection {
  title: string;
  data: Chat[];
}

/** Buckets chats into ChatGPT/Claude-style date sections (Today, Yesterday, Previous 7/30 days, then by month), most recent first. */
export function groupChatsByDate(chats: Chat[], now: Date = new Date()): ChatSection[] {
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const today = startOfDay(now);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const thirtyDaysAgo = new Date(today);
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const sorted = [...chats].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  const order: string[] = [];
  const buckets = new Map<string, Chat[]>();
  const push = (label: string, chat: Chat) => {
    if (!buckets.has(label)) {
      buckets.set(label, []);
      order.push(label);
    }
    buckets.get(label)!.push(chat);
  };

  for (const chat of sorted) {
    const updated = new Date(chat.updatedAt);
    if (updated >= today) {
      push('Today', chat);
    } else if (updated >= yesterday) {
      push('Yesterday', chat);
    } else if (updated >= sevenDaysAgo) {
      push('Previous 7 days', chat);
    } else if (updated >= thirtyDaysAgo) {
      push('Previous 30 days', chat);
    } else {
      const label = updated.toLocaleDateString(undefined, {
        month: 'long',
        year: updated.getFullYear() === now.getFullYear() ? undefined : 'numeric',
      });
      push(label, chat);
    }
  }

  return order.map((title) => ({ title, data: buckets.get(title)! }));
}
