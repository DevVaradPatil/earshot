"use client";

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

  const [loaded, setLoaded] = useState<{ key: string; songs: Song[] }>({
    key: "",
    songs: [],
  });

  // Keyed by the order it was loaded for, so "is this list current?" is
  // derived rather than cleared with a synchronous setState in the effect.
  const isStale = loaded.key !== order.join(",");
  const songs = isOpen && !isStale ? loaded.songs : [];

  useEffect(() => {
    if (!isOpen || order.length === 0) return;

    let cancelled = false;

    (async () => {
      const { data } = await supabase.from("songs").select("*").in("id", order);
      if (cancelled || !data) return;
      // `.in()` does not preserve the requested order, so re-sort to the
      // play order rather than showing whatever Postgres returned.
      const byId = new Map(data.map((song) => [song.id, song]));
      setLoaded({
        key: order.join(","),
        songs: order.map((id) => byId.get(id)).filter((s): s is Song => !!s),
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, order, supabase]);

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
    if (to < 0 || to >= songs.length) return;
    reorderQueue(from, to);
  };

  if (!isOpen) return null;

  const upNextCount = songs.findIndex((s) => s.id === activeId);
  const remaining = upNextCount === -1 ? songs.length : songs.length - upNextCount - 1;

  return (
    <aside
      aria-label="Play queue"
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

      <ol className="flex-1 overflow-y-auto p-2">
        {songs.length === 0 && (
          <li className="p-4 text-sm text-muted">The queue is empty.</li>
        )}
        {songs.map((song, index) => (
          <li
            key={song.id}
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
          </li>
        ))}
      </ol>
    </aside>
  );
};

export default Queue;
