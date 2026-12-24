"use client";

import Cover from "./Cover";
import usePlayer from "@/hooks/usePlayer";
import { Song } from "@/types";

/** The current song as a record, for the middle of the rings. */
const SongDisc: React.FC<{ song: Song; sizes: string }> = ({ song, sizes }) => {
  const isPlaying = usePlayer((state) => state.isPlaying);
  return (
    <Cover
      key={song.id}
      item={song}
      sizes={sizes}
      className={`h-full animate-disc rounded-full ${isPlaying ? "" : "[animation-play-state:paused]"}`}
    />
  );
};

export default SongDisc;
