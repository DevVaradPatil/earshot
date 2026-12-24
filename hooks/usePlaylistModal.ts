import { create } from "zustand";

import type { Playlist } from "@/types";

interface PlaylistModalStore {
  isOpen: boolean;
  /** The playlist being edited, or null when making a new one. */
  playlist: Playlist | null;
  onOpen: () => void;
  onEdit: (playlist: Playlist) => void;
  onClose: () => void;
}

const usePlaylistModal = create<PlaylistModalStore>((set) => ({
  isOpen: false,
  playlist: null,
  onOpen: () => set({ isOpen: true, playlist: null }),
  onEdit: (playlist) => set({ isOpen: true, playlist }),
  onClose: () => set({ isOpen: false }),
}));

export default usePlaylistModal;
