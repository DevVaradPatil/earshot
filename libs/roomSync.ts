import { z } from "zod";

import type { PlayerStore, SharedPlayback } from "@/hooks/usePlayer";

/** Differences smaller than this are not worth an audible jump. */
export const DRIFT_SECONDS = 1.5;
const HEARTBEAT_MS = 10_000;
/** How long a newcomer waits before concluding there is nothing to join. */
const SETTLE_MS = 1_500;
const MAX_QUEUE = 200;

// Anyone in the room can send anything, so nothing is used unchecked.
const songId = z.number().int().positive();
export const roomStateSchema = z.object({
  songId,
  isPlaying: z.boolean(),
  position: z.number().min(0).max(86_400),
  order: z.array(songId).max(MAX_QUEUE),
  repeat: z.enum(["off", "all", "one"]),
});
export type RoomState = z.infer<typeof roomStateSchema>;

interface Store {
  getState: () => PlayerStore;
  subscribe: (
    listener: (state: PlayerStore, previous: PlayerStore) => void
  ) => () => void;
}

interface RoomSyncOptions {
  store: Store;
  /** Seconds into the given track, or undefined while it is loading. */
  getPosition: (songId: number | undefined) => number | undefined;
  send: (state: RoomState) => void;
  requestState: () => void;
}

// ponytail: queues over 200 tracks are cut to a window around the current one,
// so a room's queue can end up shorter than its owner's.
const queueWindow = (order: number[], activeId: number) => {
  if (order.length <= MAX_QUEUE) return order;
  const from = Math.max(0, order.indexOf(activeId) - 20);
  return order.slice(from, from + MAX_QUEUE);
};

/**
 * Keeps a room's players in the same place.
 *
 * There is no host. Every change is sent as the complete state rather than as
 * an event, so a missed message is repaired by the next one, and whoever last
 * did something wins. The queue is part of that state: when a track ends,
 * every player works out the same next one by itself.
 *
 * No timestamps are exchanged, because two devices' clocks can disagree by far
 * more than the message takes to arrive.
 */
export const createRoomSync = ({
  store,
  getPosition,
  send,
  requestState,
}: RoomSyncOptions) => {
  let isApplying = false;
  // Until this is true, what we are playing predates the room and must not be
  // offered to anyone as the room's state.
  let isSettled = false;
  let lastStateAt = 0;
  const timers = new Set<ReturnType<typeof setTimeout>>();

  const later = (run: () => void, ms: number) => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      run();
    }, ms);
    timers.add(timer);
  };

  const currentPosition = (state: PlayerStore) =>
    getPosition(state.activeId) ?? state.pendingSeek?.position ?? 0;

  const share = (position?: number) => {
    const state = store.getState();
    if (state.activeId === undefined) return;
    lastStateAt = Date.now();
    isSettled = true;
    send({
      songId: state.activeId,
      isPlaying: state.isPlaying,
      position: position ?? currentPosition(state),
      order: queueWindow(state.order, state.activeId),
      repeat: state.repeat,
    });
  };

  const onLocalChange = (state: PlayerStore, previous: PlayerStore) => {
    if (isApplying) return;
    // The browser refused to start sound here. That is this device's problem,
    // not a pause for everyone.
    if (state.isBlocked) return;
    if (previous.isBlocked) return requestState();

    const trackChanged = state.activeId !== previous.activeId;
    const seeked =
      state.pendingSeek !== undefined &&
      state.pendingSeek.nonce !== previous.pendingSeek?.nonce;

    if (
      trackChanged ||
      seeked ||
      state.isPlaying !== previous.isPlaying ||
      state.repeat !== previous.repeat ||
      state.order !== previous.order
    ) {
      share(seeked ? state.pendingSeek?.position : trackChanged ? 0 : undefined);
    }
  };

  return {
    /** Call once connected. Returns a function that stops syncing. */
    start: () => {
      const unsubscribe = store.subscribe(onLocalChange);
      requestState();
      later(() => (isSettled = true), SETTLE_MS);
      const heartbeat = setInterval(
        () => {
          const isQuiet = Date.now() - lastStateAt >= HEARTBEAT_MS;
          if (isSettled && isQuiet && store.getState().isPlaying) share();
          // Uneven on purpose, so players do not all speak at once.
        },
        2_000 + Math.random() * 1_000
      );

      return () => {
        unsubscribe();
        clearInterval(heartbeat);
        timers.forEach(clearTimeout);
        timers.clear();
      };
    },

    /** Someone else's state arrived. */
    receive: (payload: unknown) => {
      const parsed = roomStateSchema.safeParse(payload);
      if (!parsed.success) return;
      const { position, ...shared } = parsed.data satisfies SharedPlayback & {
        position: number;
      };

      lastStateAt = Date.now();
      isSettled = true;

      const state = store.getState();
      const isElsewhere =
        state.activeId !== shared.songId ||
        Math.abs(currentPosition(state) - position) > DRIFT_SECONDS;

      isApplying = true;
      state.applyShared(shared, isElsewhere ? position : undefined);
      isApplying = false;
    },

    /** A newcomer asked where we are. The first to reply answers for all. */
    answer: () => {
      // A blocked player reads as paused, which is not what the room is doing.
      if (!isSettled || store.getState().isBlocked) return;
      const askedAt = Date.now();
      later(() => {
        if (lastStateAt <= askedAt) share();
      }, Math.random() * 300);
    },
  };
};
