/** What can be sent in a room, and how each is read out. */
export const REACTIONS = {
  "❤️": "love",
  "🔥": "fire",
  "👏": "applause",
  "😂": "laughter",
  "🎉": "party",
} as const;

export type ReactionEmoji = keyof typeof REACTIONS;

export interface Reaction {
  key: string;
  emoji: ReactionEmoji;
  /** Whose spot on the rings it rises from. */
  userId: string;
}

/** Other people's browsers send these, so nothing about them is assumed. */
export const parseReaction = (payload: unknown): Omit<Reaction, "key"> | null => {
  const { emoji, userId } = (payload ?? {}) as Record<string, unknown>;
  if (typeof emoji !== "string" || !Object.hasOwn(REACTIONS, emoji)) return null;
  if (typeof userId !== "string") return null;
  return { emoji: emoji as ReactionEmoji, userId };
};
