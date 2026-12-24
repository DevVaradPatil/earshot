"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import toast from "react-hot-toast";

import usePlayer from "./usePlayer";
import { getAudio } from "@/libs/audio";
import { Song } from "@/types";

/**
 * Drives the audio element from the store. The store holds what should be
 * happening; this makes it happen, and reports back what the browser did.
 */
export const useAudio = (song: Song | null, songUrl: string) => {
  const activeId = usePlayer((state) => state.activeId);
  const isPlaying = usePlayer((state) => state.isPlaying);
  const volume = usePlayer((state) => state.volume);
  const pendingSeek = usePlayer((state) => state.pendingSeek);
  const appliedSeek = useRef<number | undefined>(undefined);

  // One effect, because the order matters: load the track, then seek in it,
  // then play it. A seek that arrives before its track is ready simply waits.
  useEffect(() => {
    const audio = getAudio();

    if (activeId === undefined) {
      audio.pause();
      return;
    }
    if (!song || !songUrl || song.id !== activeId) return;

    if (audio.dataset.songId !== String(song.id)) {
      audio.dataset.songId = String(song.id);
      audio.src = songUrl;
    }

    if (pendingSeek && pendingSeek.nonce !== appliedSeek.current) {
      appliedSeek.current = pendingSeek.nonce;
      const waited = isPlaying ? (Date.now() - pendingSeek.requestedAt) / 1000 : 0;
      audio.currentTime = pendingSeek.position + waited;
    }

    if (!isPlaying) {
      audio.pause();
      return;
    }
    audio.play().catch((error: DOMException) => {
      // AbortError only means another track replaced this one mid-load, and
      // load failures are handled by the error event below.
      if (error.name === "NotAllowedError") usePlayer.getState().setBlocked();
    });
  }, [activeId, song, songUrl, pendingSeek, isPlaying]);

  useEffect(() => {
    const audio = getAudio();
    audio.volume = volume;
    // iOS ignores `volume` but honours `muted`.
    audio.muted = volume === 0;
  }, [volume]);

  // Pauses and resumes the app did not ask for: headphones unplugged, a phone
  // call, the lock screen.
  useEffect(() => {
    const audio = getAudio();
    const report = () => {
      if (audio.ended) return;
      usePlayer.getState().setIsPlaying(!audio.paused);
    };
    const ended = () => usePlayer.getState().playNext();
    const failed = () => {
      usePlayer.getState().setIsPlaying(false);
      toast.error("That song could not be played.");
    };

    audio.addEventListener("play", report);
    audio.addEventListener("pause", report);
    audio.addEventListener("ended", ended);
    audio.addEventListener("error", failed);
    return () => {
      audio.removeEventListener("play", report);
      audio.removeEventListener("pause", report);
      audio.removeEventListener("ended", ended);
      audio.removeEventListener("error", failed);
    };
  }, []);
};

const PRELOAD_AFTER_MS = 8_000;

/**
 * Downloads the next track into the browser cache, so it starts when this one
 * ends. Waits first: skipping through a list should not fetch every song.
 */
export const usePreload = (nextUrl: string) => {
  const isPlaying = usePlayer((state) => state.isPlaying);

  useEffect(() => {
    if (!isPlaying || !nextUrl) return;
    const timer = setTimeout(() => {
      if (nextUrl === getAudio().src) return;
      const preloader = new Audio();
      // Same as the player, or the browser would not reuse the download.
      preloader.crossOrigin = "anonymous";
      preloader.preload = "auto";
      preloader.src = nextUrl;
    }, PRELOAD_AFTER_MS);
    return () => clearTimeout(timer);
  }, [isPlaying, nextUrl]);
};

const CLOCK_EVENTS = ["timeupdate", "seeking", "durationchange", "emptied"];

const subscribeToClock = (onChange: () => void) => {
  const audio = getAudio();
  CLOCK_EVENTS.forEach((event) => audio.addEventListener(event, onChange));
  return () =>
    CLOCK_EVENTS.forEach((event) => audio.removeEventListener(event, onChange));
};

const zero = () => 0;
const readPosition = () => Math.floor(getAudio().currentTime);
const readDuration = () => {
  const { duration } = getAudio();
  return Number.isFinite(duration) ? Math.floor(duration) : 0;
};

/**
 * Position and length in whole seconds. Only the component calling this
 * re-renders as time passes, so call it as low in the tree as possible.
 */
export const usePlaybackClock = () => ({
  position: useSyncExternalStore(subscribeToClock, readPosition, zero),
  duration: useSyncExternalStore(subscribeToClock, readDuration, zero),
});
