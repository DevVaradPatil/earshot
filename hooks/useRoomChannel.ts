"use client";

import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { useSupabaseClient } from "@/hooks/useSupabase";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { useUser } from "./useUser";
import usePlayer from "./usePlayer";
import { getPlaybackPosition } from "@/libs/audio";
import { logger } from "@/libs/logger";
import { parseReaction, Reaction, ReactionEmoji } from "@/libs/reactions";
import { createRoomSync } from "@/libs/roomSync";

export interface ChatMessage {
  id: number | string;
  user_id: string | null;
  content: string;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
}

/** Who a listener says they are. Fine for a label, never proof of identity. */
export interface Listener {
  user_id: string;
  name: string;
}

export type RoomStatus = "connecting" | "open" | "closed";

const HISTORY_LIMIT = 200;
export const MAX_CHAT_LENGTH = 2000;
/** As long as the float animation. */
const REACTION_MS = 2_400;
/** So a flood of them cannot slow anyone's browser down. */
const MAX_REACTIONS = 24;
const REACTION_GAP_MS = 200;

/**
 * Music rooms over Supabase Realtime.
 *
 * This replaces the standalone `ws` server that used to run on Render. Vercel
 * cannot host a long-lived socket server on any runtime, so that process was
 * the only reason the project needed a second host. Realtime is already part
 * of the Supabase project, so the room feature is preserved in full.
 *
 * - Playback goes over an ephemeral broadcast channel; libs/roomSync.ts
 *   decides what to send and how to follow. Late joiners ask for it.
 * - Chat is inserted into `public.messages` and arrives via a
 *   postgres_changes subscription, so persistence and delivery are the same
 *   mechanism. RLS enforces `auth.uid() = user_id` on insert, which is what
 *   makes the impersonation the old server allowed impossible.
 * - Presence says who is listening.
 */
const useRoomChannel = (roomCode: string) => {
  const supabase = useSupabaseClient();
  const { user } = useUser();

  const [status, setStatus] = useState<RoomStatus>("closed");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [listeners, setListeners] = useState<Listener[]>([]);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const lastReaction = useRef(0);
  // The room this user has been admitted to. Reads, sends and the private
  // channel are all checked against that record in the database.
  const [joinedRoom, setJoinedRoom] = useState<string | null>(null);
  const userId = user?.id;
  const isMember = joinedRoom === `${userId}:${roomCode}`;

  // ---- membership --------------------------------------------------------
  useEffect(() => {
    if (!roomCode || !userId) return;
    let cancelled = false;

    (async () => {
      const { error } = await supabase
        .from("room_members")
        .upsert(
          { room_code: roomCode, user_id: userId },
          { onConflict: "room_code,user_id", ignoreDuplicates: true }
        );
      if (cancelled) return;
      if (error) {
        logger.error(error.message, { scope: "useRoomChannel", roomCode });
        return;
      }
      setJoinedRoom(`${userId}:${roomCode}`);
    })();

    return () => {
      cancelled = true;
    };
  }, [roomCode, userId, supabase]);

  // ---- history -----------------------------------------------------------
  useEffect(() => {
    if (!isMember) return;
    let cancelled = false;

    (async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("id, user_id, content, full_name, avatar_url, created_at")
        .eq("room_code", roomCode)
        // Newest first, or the limit would keep the oldest messages.
        .order("created_at", { ascending: false })
        .limit(HISTORY_LIMIT);

      if (!cancelled && !error && data) {
        setMessages((data as ChatMessage[]).reverse());
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [roomCode, isMember, supabase]);

  // ---- reactions ---------------------------------------------------------
  const showReaction = useCallback((payload: unknown) => {
    const reaction = parseReaction(payload);
    if (!reaction) return;
    const key = crypto.randomUUID();
    setReactions((prev) => [...prev, { ...reaction, key }].slice(-MAX_REACTIONS));
    setTimeout(
      () => setReactions((prev) => prev.filter((r) => r.key !== key)),
      REACTION_MS
    );
  }, []);

  const react = useCallback(
    (emoji: ReactionEmoji) => {
      if (!userId || Date.now() - lastReaction.current < REACTION_GAP_MS) return;
      lastReaction.current = Date.now();
      const payload = { emoji, userId };
      // The channel does not send your own messages back to you.
      showReaction(payload);
      channelRef.current?.send({ type: "broadcast", event: "REACTION", payload });
    },
    [userId, showReaction]
  );

  // ---- channel -----------------------------------------------------------
  const getName = useEffectEvent(
    () => user?.user_metadata?.full_name?.split(" ")[0] ?? "Listener"
  );

  useEffect(() => {
    if (!isMember || !userId) return;

    let stopSync: (() => void) | undefined;
    const broadcast = (event: string, payload: object) =>
      channel.send({ type: "broadcast", event, payload });

    const sync = createRoomSync({
      store: usePlayer,
      getPosition: getPlaybackPosition,
      send: (state) => broadcast("STATE", state),
      requestState: () => broadcast("SYNC_REQUEST", {}),
    });

    const channel: RealtimeChannel = supabase
      .channel(`room:${roomCode}`, {
        // Keyed per tab: one person may be here on two devices.
        config: { private: true, presence: { key: crypto.randomUUID() } },
      })
      .on("broadcast", { event: "STATE" }, ({ payload }) => sync.receive(payload))
      .on("broadcast", { event: "SYNC_REQUEST" }, () => sync.answer())
      .on("broadcast", { event: "REACTION" }, ({ payload }) => showReaction(payload))
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `room_code=eq.${roomCode}`,
        },
        ({ new: row }) => {
          setMessages((prev) =>
            prev.some((m) => m.id === (row as ChatMessage).id)
              ? prev
              : [...prev, row as ChatMessage]
          );
        }
      )
      .on("presence", { event: "sync" }, () => {
        const present = Object.values(channel.presenceState<Listener>()).flat();
        // One person can be here in several tabs.
        const byUser = new Map(present.map((person) => [person.user_id, person]));
        setListeners(
          [...byUser.values()].sort((a, b) => a.user_id.localeCompare(b.user_id))
        );
      });

    channelRef.current = channel;
    channel.subscribe((state) => {
      if (state === "SUBSCRIBED") {
        setStatus("open");
        channel.track({ user_id: userId, name: getName() });
        // Also reached after a reconnect, when it asks the room to catch up.
        stopSync?.();
        stopSync = sync.start();
      } else if (state === "CHANNEL_ERROR" || state === "TIMED_OUT") {
        setStatus("closed");
      } else {
        setStatus("connecting");
      }
    });

    return () => {
      stopSync?.();
      channelRef.current = null;
      supabase.removeChannel(channel);
      setStatus("closed");
    };
    // userId, not user: the session object is replaced on every token refresh,
    // which would drop and rejoin the room.
  }, [roomCode, isMember, userId, supabase, showReaction]);

  // ---- actions -----------------------------------------------------------
  const sendChat = useCallback(
    async (content: string) => {
      const trimmed = content.trim();
      if (!trimmed || trimmed.length > MAX_CHAT_LENGTH || !user) return false;

      // user_id is what RLS checks. full_name / avatar_url are convenience
      // copies for rendering; they can no longer be used to pose as somebody
      // else because the row is bound to the caller's verified id.
      const { error } = await supabase.from("messages").insert({
        room_code: roomCode,
        user_id: user.id,
        content: trimmed,
        full_name: user.user_metadata?.full_name ?? null,
        avatar_url: user.user_metadata?.avatar_url ?? null,
      });

      return !error;
    },
    [roomCode, user, supabase]
  );

  return { status, messages, listeners, reactions, sendChat, react };
};

export default useRoomChannel;
