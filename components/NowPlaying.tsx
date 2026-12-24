"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { AnimatePresence, useDragControls } from "motion/react";
import * as m from "motion/react-m";
import { LuChevronDown, LuListMusic } from "react-icons/lu";

import AddToPlaylist from "./AddToPlaylist";
import Cover from "./Cover";
import IconButton from "./IconButton";
import LikeButton from "./LikeButton";
import { SeekBar, Transport } from "./PlayerControls";
import Rings from "./Rings";
import SongCredit from "./SongCredit";
import SongDisc from "./SongDisc";
import usePlayer from "@/hooks/usePlayer";
import { Song } from "@/types";

interface NowPlayingProps {
  song: Song;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onShowQueue: () => void;
}

/**
 * The full-screen player. Phones get large artwork and can drag it down to
 * close; larger screens have the space to show the music itself.
 */
const NowPlaying: React.FC<NowPlayingProps> = ({
  song,
  isOpen,
  onOpenChange,
  onShowQueue,
}) => {
  const isPlaying = usePlayer((state) => state.isPlaying);
  const drag = useDragControls();
  // Only from the top half: the sliders below need their own dragging.
  const startDrag = (event: React.PointerEvent) => drag.start(event);

  return (
    <Dialog.Root open={isOpen} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {isOpen && (
          <Dialog.Portal key="now-playing" forceMount>
            <Dialog.Content forceMount asChild aria-describedby={undefined}>
              <m.div
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                drag="y"
                dragControls={drag}
                dragListener={false}
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0, bottom: 1 }}
                onDragEnd={(_event, { offset, velocity }) => {
                  if (offset.y > 140 || velocity.y > 600) onOpenChange(false);
                }}
                className="fixed inset-0 z-50 flex flex-col gap-y-6 overflow-hidden bg-surface px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] outline-none"
              >
                {/* The artwork's own colours, as a glow behind everything. */}
                <Cover
                  key={`glow-${song.id}`}
                  item={song}
                  sizes="96px"
                  className="pointer-events-none absolute inset-x-0 -top-1/4 aspect-square w-full scale-150 animate-fade opacity-30 blur-3xl"
                />

                <div
                  onPointerDown={startDrag}
                  className="relative flex min-h-0 flex-1 touch-none flex-col gap-y-6"
                >
                  <div className="-mx-3 flex items-center justify-between">
                    <Dialog.Close asChild>
                      <IconButton icon={LuChevronDown} label="Close player" size={28} />
                    </Dialog.Close>
                    <span className="text-sm">Now playing</span>
                    <IconButton
                      icon={LuListMusic}
                      label="Queue"
                      onClick={onShowQueue}
                    />
                  </div>
                  <m.div
                    initial={false}
                    animate={{ scale: isPlaying ? 1 : 0.86 }}
                    transition={{ type: "spring", stiffness: 260, damping: 22 }}
                    className="m-auto w-full max-w-[min(24rem,48vh)] md:hidden"
                  >
                    <Cover
                      key={song.id}
                      item={song}
                      sizes="(max-width: 768px) 90vw, 24rem"
                      className="animate-swap rounded-xl shadow-xl"
                    />
                  </m.div>
                  <Rings
                    visualize
                    className="m-auto hidden w-full max-w-[min(38rem,58vh)] md:block"
                  >
                    <SongDisc song={song} sizes="16rem" />
                  </Rings>
                </div>

                <div className="relative mx-auto flex w-full max-w-2xl items-center gap-x-2">
                  <div key={song.id} className="min-w-0 flex-1 animate-swap">
                    <Dialog.Title className="truncate text-2xl font-bold">
                      {song.title}
                    </Dialog.Title>
                    <p className="truncate">{song.author}</p>
                    <SongCredit song={song} className="mt-1" />
                  </div>
                  <AddToPlaylist songId={song.id} />
                  <LikeButton songId={song.id} />
                </div>

                <div className="relative mx-auto w-full max-w-2xl">
                  <SeekBar />
                </div>
                <div className="relative mx-auto w-full max-w-md">
                  <Transport large />
                </div>
              </m.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
};

export default NowPlaying;
