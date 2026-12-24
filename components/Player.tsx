"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useCallback, useState } from "react";
import { LuListMusic, LuMaximize2 } from "react-icons/lu";

import AddToPlaylist from "./AddToPlaylist";
import Cover from "./Cover";
import IconButton from "./IconButton";
import LikeButton from "./LikeButton";
import NowPlaying from "./NowPlaying";
import {
  PlayPauseButton,
  ProgressLine,
  SeekBar,
  Transport,
  VolumeControl,
} from "./PlayerControls";
import Queue from "./Queue";
import SongCredit from "./SongCredit";
import useActiveSong from "@/hooks/useActiveSong";
import { useAudio, usePreload } from "@/hooks/useAudio";
import useLoadSongUrl from "@/hooks/useLoadSongUrl";
import useMediaSession from "@/hooks/useMediaSession";
import usePlayer from "@/hooks/usePlayer";
import usePlayerShortcuts from "@/hooks/usePlayerShortcuts";
import useRecordPlay from "@/hooks/useRecordPlay";
import { Song } from "@/types";

const TrackInfo: React.FC<{ song: Song; children?: React.ReactNode }> = ({
  song,
  children,
}) => (
  <span className="relative min-w-0 max-md:flex-1">
    {/* The old song leaves upwards as the next one comes in. */}
    <AnimatePresence mode="popLayout" initial={false}>
      <m.span
        key={song.id}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -14 }}
        className="flex min-w-0 items-center gap-x-3"
      >
        <Cover item={song} sizes="48px" className="w-12" />
        <span className="min-w-0 text-left">
          <span className="block truncate font-medium">{song.title}</span>
          <span className="block truncate text-sm text-muted">{song.author}</span>
          {children}
        </span>
      </m.span>
    </AnimatePresence>
  </span>
);

const Player = () => {
  const { song, nextSong } = useActiveSong();
  const songUrl = useLoadSongUrl(song);
  const nextUrl = useLoadSongUrl(nextSong);
  const activeId = usePlayer((state) => state.activeId);
  const isPlaying = usePlayer((state) => state.isPlaying);
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const toggleQueue = useCallback(() => setIsQueueOpen((open) => !open), []);
  const closeQueue = useCallback(() => setIsQueueOpen(false), []);

  useAudio(song, songUrl);
  usePreload(nextUrl);
  useMediaSession(song);
  usePlayerShortcuts(song !== null, toggleQueue);
  // Recorded here, not where a song is picked: this catches auto-advance,
  // repeat and room changes too. A paused track is not being listened to.
  useRecordPlay(isPlaying ? activeId : undefined);

  if (!song) return null;

  return (
    <section
      aria-label="Player"
      className="relative shrink-0 animate-sheet-up border-t border-line bg-canvas"
    >
      <Queue isOpen={isQueueOpen} onClose={closeQueue} />
      <NowPlaying
        song={song}
        isOpen={isExpanded}
        onOpenChange={setIsExpanded}
        onShowQueue={() => {
          setIsExpanded(false);
          setIsQueueOpen(true);
        }}
      />

      {/* Phones: a compact bar that opens the full-screen player. */}
      <div className="md:hidden">
        <ProgressLine />
        <div className="flex items-center gap-x-1 px-2 py-2">
          <button
            onClick={() => setIsExpanded(true)}
            aria-label={`Open player: ${song.title} by ${song.author}`}
            className="flex min-w-0 flex-1 items-center gap-x-3 rounded-md"
          >
            <TrackInfo song={song} />
          </button>
          <LikeButton songId={song.id} />
          <PlayPauseButton />
        </div>
      </div>

      <div className="hidden grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1fr)] items-center gap-x-4 px-4 py-2 md:grid">
        <div className="flex min-w-0 items-center gap-x-3">
          <TrackInfo song={song}>
            <SongCredit song={song} />
          </TrackInfo>
          <LikeButton songId={song.id} />
        </div>
        <div className="flex flex-col items-center">
          <Transport />
          <SeekBar />
        </div>
        <div className="flex items-center justify-end gap-x-1">
          <IconButton
            icon={LuListMusic}
            label="Queue"
            aria-expanded={isQueueOpen}
            title="Queue (Q)"
            onClick={toggleQueue}
            className={isQueueOpen ? "bg-hover text-active hover:text-active" : ""}
          />
          <AddToPlaylist songId={song.id} />
          <IconButton
            icon={LuMaximize2}
            label="Full screen player"
            size={20}
            onClick={() => setIsExpanded(true)}
          />
          <div className="hidden lg:block">
            <VolumeControl />
          </div>
        </div>
      </div>
    </section>
  );
};

export default Player;
