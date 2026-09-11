import { api } from '@/lib/api/client';
import type { PromptItem } from '@/lib/types/api';

export function getPrompts() {
  return api.get<PromptItem[]>('/prompts');
}
