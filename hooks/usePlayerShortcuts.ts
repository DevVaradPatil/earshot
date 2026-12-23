"use client";

import { useEffect } from "react";

import usePlayer from "./usePlayer";
import { getPlaybackPosition } from "@/libs/audio";

const TEXT_FIELDS = "input, textarea, select, [contenteditable=true]";
const CONTROLS = "button, a[href], [role=button], [role=slider], [role=tab]";

/** Moves playback by `delta` seconds. */
export const seekBy = (delta: number) => {
  const { activeId, requestSeek } = usePlayer.getState();
  const position = getPlaybackPosition(activeId);
  if (position !== undefined) requestSeek(Math.max(0, position + delta));
};

/** Global player keys: space, arrows, and M N P S R Q. */
const usePlayerShortcuts = (enabled: boolean, onToggleQueue: () => void) => {
  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (event: KeyboardEvent) => {
      // defaultPrevented: a focused control, such as the seek bar, already
      // used this key.
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(TEXT_FIELDS)) return;
      // Space presses whatever button has focus. That must win.
      if (event.key === " " && target?.closest(CONTROLS)) return;

      const player = usePlayer.getState();
      const actions: Record<string, () => void> = {
        " ": () => player.setIsPlaying(!player.isPlaying),
        arrowright: () => seekBy(5),
        arrowleft: () => seekBy(-5),
        m: player.toggleMute,
        n: () => player.playNext(true),
        p: player.playPrevious,
        s: player.toggleShuffle,
        r: player.cycleRepeat,
        q: onToggleQueue,
      };
      const action = actions[event.key.toLowerCase()];
      if (!action) return;
      event.preventDefault();
      action();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, onToggleQueue]);
};

export default usePlayerShortcuts;
