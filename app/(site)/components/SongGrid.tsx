"use client";

import { CardGrid } from "@/components/Page";
import SongItem from "@/components/SongItem";
import useOnPlay from "@/hooks/useOnPlay";
import { Song } from "@/types";

/** The first `limit` songs as covers. Playing one queues the whole list. */
const SongGrid: React.FC<{ songs: Song[]; limit: number }> = ({ songs, limit }) => {
  const onPlay = useOnPlay(songs);
  return (
    <CardGrid>
      {songs.slice(0, limit).map((song, index) => (
        <SongItem key={song.id} data={song} onClick={onPlay} eager={index < 2} />
      ))}
    </CardGrid>
  );
};

export default SongGrid;
