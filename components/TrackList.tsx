"use client";

import { LuPlay, LuShuffle } from "react-icons/lu";

import Button from "./Button";
import LikeButton from "./LikeButton";
import MediaItem from "./MediaItem";
import useOnPlay from "@/hooks/useOnPlay";
import usePlayer from "@/hooks/usePlayer";
import { Song } from "@/types";

/** Songs as a list. Playing one queues the rest. */
const TrackList: React.FC<{
  songs: Song[];
  /** Extra buttons at the end of a row. */
  rowActions?: (song: Song) => React.ReactNode;
}> = ({ songs, rowActions }) => {
  const onPlay = useOnPlay(songs);
  return (
    <ul className="-mx-2">
      {songs.map((song) => (
        <li key={song.id} className="flex items-center gap-x-1">
          <MediaItem data={song} onClick={onPlay} />
          <LikeButton songId={song.id} />
          {rowActions?.(song)}
        </li>
      ))}
    </ul>
  );
};

/** Play and shuffle buttons for a whole list. */
export const PlayAll: React.FC<{ songs: Song[] }> = ({ songs }) => {
  const onPlay = useOnPlay(songs);
  if (songs.length === 0) return null;

  const shuffle = () => {
    onPlay(songs[Math.floor(Math.random() * songs.length)].id);
    if (!usePlayer.getState().isShuffled) usePlayer.getState().toggleShuffle();
  };

  return (
    <>
      <Button
        onClick={() => onPlay(songs[0].id)}
        className="bg-sun text-on-sun hover:opacity-85"
      >
        <LuPlay size={18} fill="currentColor" aria-hidden="true" />
        Play
      </Button>
      <Button variant="secondary" onClick={shuffle}>
        <LuShuffle size={18} aria-hidden="true" />
        Shuffle
      </Button>
    </>
  );
};

export default TrackList;
