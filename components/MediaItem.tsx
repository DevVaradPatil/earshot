"use client";

import Cover from "./Cover";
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
      aria-label={`Play ${data.title} by ${data.author}`}
      aria-current={isActive ? "true" : undefined}
      onClick={() => onClick(data.id)}
      className="flex w-full min-w-0 items-center gap-x-3 rounded-md p-2 text-left transition hover:bg-raised"
    >
      <Cover item={data} sizes="48px" className="w-12" />
      <span className="min-w-0 flex-1">
        <span className={`block truncate font-medium ${isActive ? "text-active" : ""}`}>
          {data.title}
        </span>
        <span className="block truncate text-sm text-muted">{data.author}</span>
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
