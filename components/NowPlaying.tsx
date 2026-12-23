"use client";

import Image from "next/image";
import * as Dialog from "@radix-ui/react-dialog";
import { MdKeyboardArrowDown, MdQueueMusic } from "react-icons/md";

import AddToPlaylist from "./AddToPlaylist";
import LikeButton from "./LikeButton";
import SongCredit from "./SongCredit";
import { SeekBar, Transport } from "./PlayerControls";
import useLoadImage from "@/hooks/useLoadImage";
import { Song } from "@/types";

interface NowPlayingProps {
  song: Song;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onShowQueue: () => void;
}

const ICON_BUTTON =
  "flex h-11 w-11 items-center justify-center rounded-full text-content-muted hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

/** Full-screen player for phones, opened by tapping the compact bar. */
const NowPlaying: React.FC<NowPlayingProps> = ({
  song,
  isOpen,
  onOpenChange,
  onShowQueue,
}) => {
  const artwork = useLoadImage(song);

  return (
    <Dialog.Root open={isOpen} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 flex flex-col gap-y-6 overflow-y-auto bg-surface px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] focus:outline-none data-[state=open]:animate-sheet-up md:hidden"
        >
          <div className="flex items-center justify-between">
            <Dialog.Close aria-label="Close player" className={ICON_BUTTON}>
              <MdKeyboardArrowDown size={32} aria-hidden="true" />
            </Dialog.Close>
            <span className="text-sm text-content-muted">Now playing</span>
            <button onClick={onShowQueue} aria-label="Queue" className={ICON_BUTTON}>
              <MdQueueMusic size={26} aria-hidden="true" />
            </button>
          </div>

          <div className="relative mx-auto my-auto aspect-square w-full max-w-[min(24rem,50vh)] overflow-hidden rounded-xl shadow-2xl">
            <Image
              src={artwork || "/images/music.png"}
              alt=""
              fill
              sizes="(max-width: 768px) 90vw, 24rem"
              className="object-cover"
            />
          </div>

          <div className="flex items-center gap-x-2">
            <div className="min-w-0 flex-1">
              <Dialog.Title className="truncate text-2xl font-bold">
                {song.title}
              </Dialog.Title>
              <p className="truncate text-content-muted">{song.author}</p>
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
};

export default NowPlaying;
