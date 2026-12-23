"use client";

import Image from "next/image";
import { useCallback, useState } from "react";
import { MdQueueMusic } from "react-icons/md";

import AddToPlaylist from "./AddToPlaylist";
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
import useLoadImage from "@/hooks/useLoadImage";
import useLoadSongUrl from "@/hooks/useLoadSongUrl";
import useMediaSession from "@/hooks/useMediaSession";
import usePlayer from "@/hooks/usePlayer";
import usePlayerShortcuts from "@/hooks/usePlayerShortcuts";
import useRecordPlay from "@/hooks/useRecordPlay";
import { Song } from "@/types";

const TrackInfo: React.FC<{ song: Song }> = ({ song }) => {
  const artwork = useLoadImage(song);
  return (
    <>
      <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md">
        <Image
          src={artwork || "/images/music.png"}
          alt=""
          fill
          sizes="48px"
          className="object-cover"
        />
      </span>
      <span className="min-w-0 text-left">
        <span className="block truncate font-medium text-white">{song.title}</span>
        <span className="block truncate text-sm text-content-muted">{song.author}</span>
      </span>
    </>
  );
};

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
    <section aria-label="Player" className="relative shrink-0 bg-canvas">
      <Queue isOpen={isQueueOpen} onClose={closeQueue} />

      {/* Phones: a compact bar that opens the full-screen player. */}
      <div className="md:hidden">
        <ProgressLine />
        <div className="flex items-center gap-x-1 px-2 py-2">
          <button
            onClick={() => setIsExpanded(true)}
            aria-label={`Open player: ${song.title} by ${song.author}`}
            className="flex min-w-0 flex-1 items-center gap-x-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <TrackInfo song={song} />
          </button>
          <LikeButton songId={song.id} />
          <PlayPauseButton />
        </div>
        <NowPlaying
          song={song}
          isOpen={isExpanded}
          onOpenChange={setIsExpanded}
          onShowQueue={() => {
            setIsExpanded(false);
            setIsQueueOpen(true);
          }}
        />
      </div>

      <div className="hidden grid-cols-[1fr_minmax(0,40rem)_1fr] items-center gap-x-4 px-4 py-2 md:grid">
        <div className="flex min-w-0 items-center gap-x-3">
          <TrackInfo song={song} />
          <LikeButton songId={song.id} />
          <SongCredit song={song} className="hidden shrink-0 xl:block" />
        </div>
        <div className="flex flex-col items-center">
          <Transport />
          <SeekBar />
        </div>
        <div className="flex items-center justify-end gap-x-1">
          <button
            onClick={toggleQueue}
            aria-label="Queue"
            aria-expanded={isQueueOpen}
            title="Queue (Q)"
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              isQueueOpen ? "text-accent" : "text-content-muted hover:text-white"
            }`}
          >
            <MdQueueMusic size={24} aria-hidden="true" />
          </button>
          <AddToPlaylist songId={song.id} />
          <VolumeControl />
        </div>
      </div>
    </section>
  );
};

export default Player;
