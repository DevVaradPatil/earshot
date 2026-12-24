"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { LuChevronDown, LuListMusic } from "react-icons/lu";

import AddToPlaylist from "./AddToPlaylist";
import Cover from "./Cover";
import IconButton from "./IconButton";
import LikeButton from "./LikeButton";
import { SeekBar, Transport } from "./PlayerControls";
import SongCredit from "./SongCredit";
import { Song } from "@/types";

interface NowPlayingProps {
  song: Song;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onShowQueue: () => void;
}

/** Full-screen player for phones, opened by tapping the compact bar. */
const NowPlaying: React.FC<NowPlayingProps> = ({
  song,
  isOpen,
  onOpenChange,
  onShowQueue,
}) => (
  <Dialog.Root open={isOpen} onOpenChange={onOpenChange}>
    <Dialog.Portal>
      <Dialog.Content
        aria-describedby={undefined}
        className="fixed inset-0 z-50 flex flex-col gap-y-6 overflow-y-auto bg-surface px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] outline-none data-[state=open]:animate-sheet-up md:hidden"
      >
        <div className="-mx-3 flex items-center justify-between">
          <Dialog.Close asChild>
            <IconButton icon={LuChevronDown} label="Close player" size={28} />
          </Dialog.Close>
          <span className="text-sm text-muted">Now playing</span>
          <IconButton icon={LuListMusic} label="Queue" onClick={onShowQueue} />
        </div>

        <Cover
          item={song}
          sizes="(max-width: 768px) 90vw, 24rem"
          className="mx-auto my-auto w-full max-w-[min(24rem,48vh)] rounded-xl shadow-xl"
        />

        <div className="flex items-center gap-x-2">
          <div className="min-w-0 flex-1">
            <Dialog.Title className="truncate text-2xl font-bold">
              {song.title}
            </Dialog.Title>
            <p className="truncate text-muted">{song.author}</p>
            <SongCredit song={song} className="mt-1" />
          </div>
          <AddToPlaylist songId={song.id} />
          <LikeButton songId={song.id} />
        </div>

        <SeekBar />
        <Transport large />
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
);

export default NowPlaying;
