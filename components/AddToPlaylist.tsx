import Modal from "./Modal";
import useAuthModal from "@/hooks/useAuthModel";
import { useUser } from "@/hooks/useUser";
import { Playlist } from "@/types";
import { useSupabaseClient } from "@/hooks/useSupabase";
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { togglePlaylistSong } from "@/actions/mutations";
import toast from "react-hot-toast";
import { LuCheck, LuListPlus, LuPlus } from "react-icons/lu";

import Cover from "./Cover";
import IconButton from "./IconButton";

interface AddToPlaylistProps {
  songId: number | undefined;
}

const AddToPlaylist: React.FC<AddToPlaylistProps> = ({ songId }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  // Which playlists already contain this song. Read from playlist_songs on
  // open rather than inferred from an array column on each playlist row.
  const [membership, setMembership] = useState<Set<number>>(new Set());
  const supabaseClient = useSupabaseClient();
  const { user } = useUser();
  const router = useRouter();
  const authModal = useAuthModal();

  const openModal = async () => {
    if (!user) return authModal.onOpen();
    setIsModalOpen(true);
    if (songId === undefined) return;

    try {
      const [{ data: playlistData, error }, { data: memberRows }] = await Promise.all([
        supabaseClient.from("playlists").select("*").eq("user_id", user.id),
        supabaseClient
          .from("playlist_songs")
          .select("playlist_id")
          .eq("song_id", songId),
      ]);

      if (error) {
        toast.error("Could not load your playlists.");
        return;
      }

      setPlaylists(playlistData ?? []);
      setMembership(new Set((memberRows ?? []).map((row) => row.playlist_id)));
    } catch {
      toast.error("Error Fetching Playlists");
    }
  };

  const handleAddToPlaylist = async (playlistId: number) => {
    if (songId === undefined) return;

    // Ownership, existence and ordering are all decided server-side now. The
    // browser previously did a read, a branch and a write of its own, none of
    // which anything but RLS was checking.
    const result = await togglePlaylistSong(playlistId, songId);

    if ("error" in result) {
      toast.error(result.error);
      setIsModalOpen(false);
      return;
    }

    setMembership((prev) => {
      const next = new Set(prev);
      if (result.added) next.add(playlistId);
      else next.delete(playlistId);
      return next;
    });

    toast.success(
      result.added ? "Song added to playlist" : "Song removed from playlist"
    );
    setIsModalOpen(false);
    router.refresh();
  };

  return (
    <>
      <IconButton icon={LuListPlus} label="Add to playlist" onClick={openModal} />

      <Modal
        title="Add to playlist"
        description={
          playlists.length > 0
            ? "Choose the playlists this song belongs in."
            : "You have no playlists yet. Create one first."
        }
        isOpen={isModalOpen}
        onChange={setIsModalOpen}
      >
        <ul className="flex flex-col gap-3">
          {playlists.map((playlist) => {
            const isAdded = membership.has(playlist.id);
            return (
              <li key={playlist.id} className="flex items-center gap-3">
                <Cover item={playlist} sizes="48px" className="w-12" />
                <span className="min-w-0 flex-1 truncate">{playlist.name}</span>
                <IconButton
                  icon={isAdded ? LuCheck : LuPlus}
                  label={
                    isAdded ? `Remove from ${playlist.name}` : `Add to ${playlist.name}`
                  }
                  aria-pressed={isAdded}
                  onClick={() => handleAddToPlaylist(playlist.id)}
                  className={
                    isAdded
                      ? "bg-primary text-on-primary hover:text-on-primary"
                      : "bg-raised text-content"
                  }
                />
              </li>
            );
          })}
        </ul>
      </Modal>
    </>
  );
};

export default AddToPlaylist;
