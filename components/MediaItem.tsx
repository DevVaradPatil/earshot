"use client";

import Cover from "./Cover";
import PlayingBars from "./PlayingBars";
import usePlayer from "@/hooks/usePlayer";
import { formatTime } from "@/libs/helpers";
import { Song } from "@/types";

interface MediaItemProps {
  data: Song;
  onClick: (id: number) => void;
}

/** A song as one row in a list. */
const MediaItem: React.FC<MediaItemProps> = ({ data, onClick }) => {
  const isActive = usePlayer((state) => state.activeId === data.id);

  return (
    <button
      type="button"
      aria-current={isActive ? "true" : undefined}
      onClick={() => onClick(data.id)}
      className="flex w-full min-w-0 items-center gap-x-3 rounded-md p-2 text-left transition hover:bg-raised"
    >
      <span className="relative shrink-0">
        <Cover item={data} sizes="48px" className="w-12" />
        {isActive && (
          <span className="absolute inset-0 flex animate-fade items-center justify-center rounded-md bg-black/55 text-sun">
            <PlayingBars className="h-5 w-5" />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block truncate font-medium ${isActive ? "text-active" : ""}`}>
          <span className="sr-only">Play </span>
          {data.title}
        </span>
        <span className="block truncate text-sm text-muted">
          <span className="sr-only">by </span>
          {data.author}
        </span>
      </span>
      {data.duration_seconds && (
        <span className="shrink-0 text-sm text-muted tabular-nums">
          {formatTime(data.duration_seconds)}
        </span>
      )}
    </button>
  );
};

export default MediaItem;
