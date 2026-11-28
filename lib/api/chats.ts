import { api } from "@/lib/api/client";
import type {
  AnswerConfidence,
  Artifact,
  ArtifactDownloadLink,
  Chat,
  ChatMessage,
  ChatWithMessages,
  Citation,
  MessageFeedback,
  Perspective,
  ShareResponse,
  UsageInfo,
} from "@/lib/types/api";

// Two backend endpoints so far (GET /subscriptions/plans, PATCH /users/country) turned out not
// to match the { key: [...] } / { message } wrapper shapes CLAUDE.md implied — see docs/api.md.
// Every list/creation response here is treated the same way: accept either the assumed wrapper
// or a bare value, warn in dev if neither matches, and never let a shape mismatch crash the UI.

// Confirmed live (POST /chats, 2026-07-24 — see docs/api.md): the backend's internal field for
// perspective is `category`, and it comes back on both the chat and every message instead of
// `perspective`. Citation ids also come back as JSON numbers, not strings. Both are normalized
// here so the rest of the app can keep trusting `Chat`/`ChatMessage`/`Citation` as documented.
interface RawCitation {
  id: string | number;
  kind: string;
  text: string;
  url: string | null;
}

interface RawArtifact {
  id: string | number;
  kind: string;
  filename: string;
  mime_type?: string;
  summary?: string;
  citation_ids?: (string | number)[];
  byte_size?: number;
}

interface RawChatMessage extends Omit<
  ChatMessage,
  "perspective" | "metadata" | "content"
> {
  // Confirmed 2026-07-25: at least one live response path delivers a message without a `content`
  // field, which crashed MessageBubble's `.split(' ')`. The real wire field name isn't confirmed
  // yet (see docs/api.md) — accept the plausible alternates and never let this come out undefined.
  content?: string | null;
  perspective?: Perspective | null;
  category?: Perspective | null;
  metadata: {
    citations?: RawCitation[];
    acf?: AnswerConfidence;
    artifacts?: RawArtifact[];
    feedback?: MessageFeedback | null;
  } | null;
}

interface RawChat extends Omit<Chat, "perspective"> {
  perspective?: Perspective | null;
  category?: Perspective | null;
  messages?: RawChatMessage[];
}

function normalizeCitation(raw: RawCitation): Citation {
  return {
    id: String(raw.id),
    kind: raw.kind,
    text: raw.text,
    url: raw.url ?? null,
  };
}

function normalizeMessage(raw: RawChatMessage): ChatMessage {
  const rawUnknown = raw as unknown as Record<string, unknown>;
  const content =
    raw.content ??
    (rawUnknown.text as string | undefined) ??
    (rawUnknown.answer as string | undefined) ??
    (rawUnknown.body as string | undefined);
  if (__DEV__ && typeof content !== "string") {
    console.warn(
      "[api] chat message missing `content` — raw keys:",
      Object.keys(raw),
    );
  }
  return {
    ...raw,
    content: content ?? "",
    perspective: raw.perspective ?? raw.category ?? null,
    metadata: raw.metadata
      ? {
          citations: (raw.metadata.citations ?? []).map(normalizeCitation),
          acf: raw.metadata.acf
            ? {
                ...raw.metadata.acf,
                bandLabel:
                  (
                    raw.metadata.acf as AnswerConfidence & {
                      band_label?: string;
                    }
                  ).band_label ?? raw.metadata.acf.bandLabel,
              }
            : undefined,
          artifacts: raw.metadata.artifacts?.map(
            (artifact): Artifact => ({
              id: String(artifact.id),
              kind: artifact.kind,
              filename: artifact.filename,
              mimeType: artifact.mime_type,
              summary: artifact.summary,
              citationIds: artifact.citation_ids?.map(String),
              byteSize: artifact.byte_size,
            }),
          ),
          feedback: raw.metadata.feedback ?? null,
        }
      : null,
  };
}

function normalizeChat(raw: RawChat): Chat {
  return { ...raw, perspective: raw.perspective ?? raw.category ?? null };
}

export async function listChats(includeArchived: boolean) {
  const raw = await api.get<{ chats: RawChat[] } | RawChat[]>("/chats", {
    includeArchived,
  });
  const rawChats = Array.isArray(raw) ? raw : raw?.chats;
  if (__DEV__ && !Array.isArray(rawChats)) {
    console.warn(
      "[api] GET /chats returned an unexpected shape:",
      JSON.stringify(raw),
    );
  }
  return { chats: (rawChats ?? []).map(normalizeChat) };
}

export async function getChat(chatId: string) {
  const raw = await api.get<RawChat & { messages?: RawChatMessage[] }>(
    `/chats/${chatId}`,
  );
  if (__DEV__ && !Array.isArray(raw?.messages)) {
    console.warn(
      `[api] GET /chats/${chatId} returned an unexpected shape:`,
      JSON.stringify(raw),
    );
  }
  const messages = (raw?.messages ?? []).map(normalizeMessage);
  return { ...normalizeChat(raw), messages } as ChatWithMessages;
}

interface CreateChatRaw extends Partial<RawChat> {
  chat?: RawChat;
  message?: RawChatMessage;
  usage?: UsageInfo;
}

export async function createChat(input: {
  message: string;
  perspective: Perspective;
}) {
  const raw = await api.post<CreateChatRaw>("/chats", input);
  // Assumed shape was { chat: {...}, message: {...}, usage: {...} }. Confirmed live shape is the
  // chat's own fields flattened at the top level, with BOTH new messages (user + assistant) in
  // its `messages` array — there is no separate top-level `message` field. Fall back to the last
  // assistant message in that array when `message` isn't present, so the reply isn't silently
  // dropped from the newly created chat.
  const rawChat =
    raw?.chat ?? (raw?.id ? (raw as unknown as RawChat) : undefined);
  const chat = rawChat ? normalizeChat(rawChat) : undefined;
  const rawMessage =
    raw?.message ??
    [...(rawChat?.messages ?? [])]
      .reverse()
      .find((m) => m.role === "assistant");
  const message = rawMessage ? normalizeMessage(rawMessage) : undefined;
  if (__DEV__ && (!chat?.id || !message)) {
    console.warn(
      "[api] POST /chats returned an unexpected shape:",
      JSON.stringify(raw),
    );
  }
  return { chat, message, usage: raw?.usage };
}

export async function sendMessage(
  chatId: string,
  input: { message: string; perspective?: Perspective },
) {
  const raw = await api.post<
    {
      message?: RawChatMessage;
      messages?: RawChatMessage[];
      usage?: UsageInfo;
    } & Partial<RawChatMessage>
  >(`/chats/${chatId}/messages`, input);
  // Accept the documented updated-chat shape as well as older wrapped/flattened responses.
  const rawMessage =
    raw?.message ??
    [...(raw?.messages ?? [])]
      .reverse()
      .find((message) => message.role === "assistant") ??
    (raw?.id ? (raw as unknown as RawChatMessage) : undefined);
  const message = rawMessage ? normalizeMessage(rawMessage) : undefined;
  if (__DEV__ && !message?.id) {
    console.warn(
      `[api] POST /chats/${chatId}/messages returned an unexpected shape:`,
      JSON.stringify(raw),
    );
  }
  return { message, usage: raw?.usage };
}

export function renameChat(chatId: string, title: string) {
  return api.patch<{ chat: Chat }>(`/chats/${chatId}`, { title });
}

export function archiveChat(chatId: string) {
  return api.post<void>(`/chats/${chatId}/archive`);
}

export function unarchiveChat(chatId: string) {
  return api.post<void>(`/chats/${chatId}/unarchive`);
}

export function deleteChat(chatId: string) {
  return api.delete<void>(`/chats/${chatId}`);
}

export function shareChat(chatId: string) {
  return api.post<ShareResponse>(`/chats/${chatId}/share`);
}

export async function getSharedChat(shareToken: string) {
  const raw = await api.get<RawChat & { messages?: RawChatMessage[] }>(
    `/chats/share/${shareToken}`,
    undefined,
    true,
  );
  return {
    ...normalizeChat(raw),
    messages: (raw.messages ?? []).map((message) => {
      const normalized = normalizeMessage(message);
      return {
        ...normalized,
        metadata: normalized.metadata
          ? {
              citations: normalized.metadata.citations,
              acf: normalized.metadata.acf,
            }
          : null,
      };
    }),
  } as ChatWithMessages;
}

export function submitFeedback(
  messageId: string,
  input: { score: 0 | 1; comment?: string },
) {
  return api.post<{ feedback: MessageFeedback }>(
    `/chats/messages/${messageId}/feedback`,
    input,
  );
}

/**
 * returns a short-lived signed link for an export. Call it on every tap and never
 * cache it, because the link expires. A 410 means the export itself expired.
 */
export function getArtifactDownloadLink(messageId: string, artifactId: string) {
  return api.get<ArtifactDownloadLink>(
    `/chats/messages/${encodeURIComponent(messageId)}/artifacts/${encodeURIComponent(artifactId)}/download`,
  );
}
