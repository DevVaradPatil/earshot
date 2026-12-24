"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useState } from "react";
import { LuArrowDown, LuArrowUp, LuGripVertical, LuX } from "react-icons/lu";

import IconButton from "./IconButton";

import { useSupabaseClient } from "@/hooks/useSupabase";
import usePlayer from "@/hooks/usePlayer";
import { Song } from "@/types";
import MediaItem from "./MediaItem";

interface QueueProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * The queue was previously state with no UI — `ids` existed in the store but
 * nothing rendered it, so there was no way to see or change what was coming.
 *
 * Renders the play order (the shuffled sequence when shuffle is on), not the
 * insertion order, so what you read is what you will hear.
 */
const Queue: React.FC<QueueProps> = ({ isOpen, onClose }) => {
  const supabase = useSupabaseClient();
  const order = usePlayer((state) => state.order);
  const activeId = usePlayer((state) => state.activeId);
  const setId = usePlayer((state) => state.setId);
  const removeFromQueue = usePlayer((state) => state.removeFromQueue);
  const reorderQueue = usePlayer((state) => state.reorderQueue);

  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dropIndex, setDropIndex] = useState<number | null>(null);

  // Every song seen so far, so reordering moves rows instead of reloading them.
  const [known, setKnown] = useState<ReadonlyMap<number, Song>>(new Map());
  const songs = order.map((id) => known.get(id)).filter((s): s is Song => !!s);
  const missing = order.filter((id) => !known.has(id)).join(",");

  useEffect(() => {
    if (!isOpen || !missing) return;

    let cancelled = false;

    (async () => {
      const { data } = await supabase
        .from("songs")
        .select("*")
        .in("id", missing.split(",").map(Number));
      if (cancelled || !data) return;
      setKnown(
        (before) => new Map([...before, ...data.map((s) => [s.id, s] as const)])
      );
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, missing, supabase]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const handleDrop = (targetIndex: number) => {
    if (dragIndex !== null) reorderQueue(dragIndex, targetIndex);
    setDragIndex(null);
    setDropIndex(null);
  };

  // Drag and drop is mouse-only, so every row also gets move up/down buttons.
  // Without them the queue would be reorderable only with a pointer.
  const move = (from: number, delta: number) => {
    const to = from + delta;
    if (to < 0 || to >= order.length) return;
    reorderQueue(from, to);
  };

  const upNextCount = songs.findIndex((s) => s.id === activeId);
  const remaining = upNextCount === -1 ? songs.length : songs.length - upNextCount - 1;

  return (
    <AnimatePresence>
      {isOpen && (
        <m.aside
          aria-label="Play queue"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          className="absolute bottom-full right-0 z-40 w-full max-w-sm h-[60dvh] flex flex-col rounded-t-xl border border-line bg-surface shadow-xl"
        >
          <header className="flex items-center justify-between border-b border-line px-4 py-3">
            <div>
              <h2 className="font-semibold text-content">Queue</h2>
              <p className="text-xs text-muted">
                {remaining} {remaining === 1 ? "track" : "tracks"} up next
              </p>
            </div>
            <IconButton icon={LuX} label="Close queue" onClick={onClose} />
          </header>

          <m.ol layoutScroll className="flex-1 overflow-y-auto p-2">
            {order.length === 0 && (
              <li className="p-4 text-sm text-muted">The queue is empty.</li>
            )}
            <AnimatePresence initial={false} mode="popLayout">
              {songs.map((song, index) => (
                <m.li key={song.id} layout="position" exit={{ opacity: 0, x: 40 }}>
                  <div
                    draggable
                    onDragStart={() => setDragIndex(index)}
                    onDragEnter={() => setDropIndex(index)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDrop(index)}
                    onDragEnd={() => {
                      setDragIndex(null);
                      setDropIndex(null);
                    }}
                    className={`group flex items-center gap-x-1 rounded-md ${
                      song.id === activeId ? "bg-raised" : ""
                    } ${dragIndex === index ? "opacity-40" : ""} ${
                      dropIndex === index && dragIndex !== index
                        ? "border-t-2 border-active"
                        : "border-t-2 border-transparent"
                    }`}
                  >
                    <LuGripVertical
                      size={18}
                      aria-hidden="true"
                      className="shrink-0 cursor-grab hidden text-subtle opacity-0 group-hover:opacity-100 md:block"
                    />
                    <div className="min-w-0 flex-1">
                      <MediaItem data={song} onClick={setId} />
                    </div>
                    <div className="flex shrink-0 items-center transition focus-within:opacity-100 group-hover:opacity-100 md:opacity-0">
                      <IconButton
                        icon={LuArrowUp}
                        label={`Move ${song.title} up in the queue`}
                        size={16}
                        onClick={() => move(index, -1)}
                        disabled={index === 0}
                        className="w-8"
                      />
                      <IconButton
                        icon={LuArrowDown}
                        label={`Move ${song.title} down in the queue`}
                        size={16}
                        onClick={() => move(index, 1)}
                        disabled={index === songs.length - 1}
                        className="w-8"
                      />
                      <IconButton
                        icon={LuX}
                        label={`Remove ${song.title} from the queue`}
                        size={16}
                        onClick={() => removeFromQueue(song.id)}
                        className="w-8"
                      />
                    </div>
                  </div>
                </m.li>
              ))}
            </AnimatePresence>
          </m.ol>
        </m.aside>
      )}
    </AnimatePresence>
  );
};

export default Queue;
