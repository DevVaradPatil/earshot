import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

import {
  getNextId,
  getPreviousId,
  moveItem,
  nextRepeatMode,
  shuffleKeepingFirst,
  type RepeatMode,
} from "@/libs/queue";

/** What a music room shares: enough to put another player in the same place. */
export interface SharedPlayback {
  songId: number;
  isPlaying: boolean;
  order: number[];
  repeat: RepeatMode;
}

export interface PlayerStore {
  /** The queue in the order it was added. */
  ids: number[];
  /** The queue in play order — reshuffled when shuffle is on. */
  order: number[];
  activeId?: number;
  /** What should be happening. hooks/useAudio.ts makes the browser follow. */
  isPlaying: boolean;
  /** The browser refused to start sound without a tap. */
  isBlocked: boolean;
  volume: number;
  volumeBeforeMute: number;
  isShuffled: boolean;
  repeat: RepeatMode;

  /** Starts a track that is already in the queue. */
  setId: (id: number) => void;
  setIds: (ids: number[]) => void;
  /** Starts `id` with `ids` as the new queue. */
  playFrom: (id: number, ids: number[]) => void;
  setIsPlaying: (isPlaying: boolean) => void;
  setBlocked: () => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  /** `isExplicit` marks a user press, which advances even under repeat-one. */
  playNext: (isExplicit?: boolean) => void;
  playPrevious: () => void;
  removeFromQueue: (id: number) => void;
  /** Removes a track that no longer exists, moving on if it was active. */
  dropMissing: (id: number) => void;
  reorderQueue: (from: number, to: number) => void;
  /**
   * Ask the player to seek. This is an intent rather than a direct call,
   * because the track may still be loading; the nonce makes repeat seeks to
   * the same position distinguishable.
   */
  pendingSeek?: { position: number; nonce: number; requestedAt: number };
  requestSeek: (position: number) => void;
  /** Adopts a room's playback. Omit `position` to leave it alone. */
  applyShared: (shared: SharedPlayback, position?: number) => void;
  reset: () => void;
}

/**
 * Playback queue state.
 *
 * Navigation rules live in libs/queue.ts as pure functions so they can be
 * tested without mounting a player; this store holds state and delegates.
 *
 * Position and duration are deliberately absent: they change constantly and
 * would re-render every subscriber. Read them with usePlaybackClock.
 *
 * Consumers should subscribe with a selector: `usePlayer((s) => s.activeId)`.
 */
let seekCount = 0;
const seekTo = (position: number) => ({
  pendingSeek: { position, nonce: ++seekCount, requestedAt: Date.now() },
});

/**
 * Starts `id`. When it is already the active track nothing about it changes,
 * so it has to be rewound explicitly or a repeat would never sound.
 */
const start = (state: PlayerStore, id: number): Partial<PlayerStore> => ({
  activeId: id,
  isPlaying: true,
  isBlocked: false,
  ...(id === state.activeId ? seekTo(0) : { pendingSeek: undefined }),
});

const usePlayer = create<PlayerStore>()(
  persist(
    (set, get) => ({
      ids: [],
      order: [],
      activeId: undefined,
      isPlaying: false,
      isBlocked: false,
      volume: 1,
      volumeBeforeMute: 1,
      isShuffled: false,
      repeat: "off",

      // Choosing the track that is already active resumes it, not restarts it.
      setId: (id: number) =>
        set((state) =>
          id === state.activeId
            ? { isPlaying: true, isBlocked: false }
            : start(state, id)
        ),

      // One update, so a music room sees one change and not two.
      playFrom: (id: number, ids: number[]) =>
        set((state) => ({
          ...(id === state.activeId
            ? { isPlaying: true, isBlocked: false }
            : start(state, id)),
          ids,
          order: state.isShuffled ? shuffleKeepingFirst(ids, id) : ids,
        })),

      setIds: (ids: number[]) =>
        set((state) => ({
          ids,
          order: state.isShuffled
            ? shuffleKeepingFirst(ids, state.activeId ?? ids[0])
            : ids,
        })),

      setIsPlaying: (isPlaying: boolean) =>
        set((state) => ({ isPlaying, isBlocked: isPlaying ? false : state.isBlocked })),
      setBlocked: () => set({ isPlaying: false, isBlocked: true }),
      setVolume: (volume: number) => set({ volume }),
      toggleMute: () =>
        set((state) =>
          state.volume === 0
            ? { volume: state.volumeBeforeMute }
            : { volume: 0, volumeBeforeMute: state.volume }
        ),

      toggleShuffle: () =>
        set((state) => {
          const isShuffled = !state.isShuffled;
          return {
            isShuffled,
            order: isShuffled
              ? shuffleKeepingFirst(state.ids, state.activeId ?? state.ids[0])
              : state.ids,
          };
        }),

      cycleRepeat: () => set((state) => ({ repeat: nextRepeatMode(state.repeat) })),

      playNext: (isExplicit = false) => {
        const { order, activeId, repeat } = get();
        const next = getNextId(order, activeId, repeat, isExplicit);
        if (next === undefined) {
          set({ isPlaying: false });
          return;
        }
        set((state) => start(state, next));
      },

      playPrevious: () => {
        const { order, activeId } = get();
        const previous = getPreviousId(order, activeId);
        if (previous !== undefined) set((state) => start(state, previous));
      },

      removeFromQueue: (id: number) =>
        set((state) => ({
          ids: state.ids.filter((queued) => queued !== id),
          order: state.order.filter((queued) => queued !== id),
        })),

      dropMissing: (id: number) => {
        const { order, activeId, repeat } = get();
        const next = getNextId(order, id, repeat, true);
        get().removeFromQueue(id);
        if (activeId !== id) return;
        set({
          activeId: next === id ? undefined : next,
          isPlaying: next !== undefined && next !== id && get().isPlaying,
          pendingSeek: undefined,
        });
      },

      // Reorders the play order only. `ids` keeps the original sequence so
      // turning shuffle off still restores what the user started with.
      reorderQueue: (from: number, to: number) =>
        set((state) => ({ order: moveItem(state.order, from, to) })),

      requestSeek: (position: number) => set(seekTo(position)),

      applyShared: ({ songId, isPlaying, order, repeat }, position) =>
        set((state) => ({
          activeId: songId,
          // Still waiting for a tap: stay blocked rather than fail again.
          isPlaying: isPlaying && !state.isBlocked,
          isBlocked: isPlaying && state.isBlocked,
          repeat,
          ...(order.join() === state.order.join()
            ? {}
            : { ids: order, order, isShuffled: false }),
          ...(position === undefined ? {} : seekTo(position)),
        })),

      reset: () =>
        set({
          ids: [],
          order: [],
          activeId: undefined,
          isPlaying: false,
          isBlocked: false,
          isShuffled: false,
          repeat: "off",
          pendingSeek: undefined,
        }),
    }),
    {
      name: "spotify2o-player",
      storage: createJSONStorage(() => localStorage),
      // FEAT-12 — the queue and preferences survive a reload. isPlaying is
      // excluded on purpose: browsers block autoplay on a fresh load, so
      // restoring it true would show a play state that is not real.
      partialize: (state) => ({
        ids: state.ids,
        order: state.order,
        activeId: state.activeId,
        volume: state.volume,
        volumeBeforeMute: state.volumeBeforeMute,
        isShuffled: state.isShuffled,
        repeat: state.repeat,
      }),
    }
  )
);

export default usePlayer;
