"use client";

import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { LuPencil, LuX } from "react-icons/lu";

import { deletePlaylist, togglePlaylistSong } from "@/actions/mutations";
import Button from "@/components/Button";
import ConfirmDelete from "@/components/ConfirmDelete";
import IconButton from "@/components/IconButton";
import TrackList from "@/components/TrackList";
import usePlaylistModal from "@/hooks/usePlaylistModal";
import { Playlist, Song } from "@/types";

/** Edit and delete, for the owner of a playlist. */
export const OwnerButtons: React.FC<{ playlist: Playlist }> = ({ playlist }) => {
  const router = useRouter();
  const onEdit = usePlaylistModal((state) => state.onEdit);

  return (
    <>
      <Button variant="secondary" onClick={() => onEdit(playlist)}>
        <LuPencil size={18} aria-hidden="true" />
        Edit
      </Button>
      <ConfirmDelete
        label="Delete playlist"
        description="The songs in it stay in the library. This cannot be undone."
        onConfirm={() => deletePlaylist(playlist.id)}
        onDone={() => {
          toast.success("Playlist deleted");
          router.push("/");
          router.refresh();
        }}
      />
    </>
  );
};

/** The songs, each with a button to take it out of the playlist. */
export const OwnerTracks: React.FC<{ playlistId: number; songs: Song[] }> = ({
  playlistId,
  songs,
}) => {
  const router = useRouter();

  const remove = async (song: Song) => {
    const result = await togglePlaylistSong(playlistId, song.id);
    if ("error" in result) return toast.error(result.error);
    toast.success("Song removed from playlist");
    router.refresh();
  };

  return (
    <TrackList
      songs={songs}
      rowActions={(song) => (
        <IconButton
          icon={LuX}
          label={`Remove ${song.title} from this playlist`}
          size={18}
          onClick={() => remove(song)}
        />
      )}
    />
  );
};
