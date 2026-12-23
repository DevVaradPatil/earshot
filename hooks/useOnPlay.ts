import { Song } from "@/types";
import { rememberSongs } from "./useActiveSong";
import usePlayer from "./usePlayer";

/**
 * Starts a song with the list it was picked from as the queue. Open to
 * everyone: listening needs no account.
 */
const useOnPlay = (songs: Song[]) => {
  const playFrom = usePlayer((state) => state.playFrom);
  return (id: number) => {
    rememberSongs(songs);
    playFrom(
      id,
      songs.map((song) => song.id)
    );
  };
};

export default useOnPlay;
