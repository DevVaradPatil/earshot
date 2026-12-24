"use client";

import { LuPlay } from "react-icons/lu";

import Cover from "./Cover";
import PlayingBars from "./PlayingBars";
import usePlayer from "@/hooks/usePlayer";
import { Song } from "@/types";

export const CARD_SIZES = "(max-width: 640px) 50vw, (max-width: 1280px) 30vw, 12rem";

interface SongItemProps {
  data: Song;
  onClick: (id: number) => void;
  eager?: boolean;
}

/** A song as a cover in a grid. */
const SongItem: React.FC<SongItemProps> = ({ data, onClick, eager }) => {
  const isActive = usePlayer((state) => state.activeId === data.id);

  return (
    <li>
      <button
        type="button"
        aria-current={isActive ? "true" : undefined}
        onClick={() => onClick(data.id)}
        className="group block w-full rounded-md text-left transition active:scale-97"
      >
        <span className="relative block">
          <Cover item={data} sizes={CARD_SIZES} eager={eager} />
          <span
            aria-hidden="true"
            className={`absolute right-3 bottom-3 flex h-11 w-11 items-center justify-center rounded-full bg-sun text-on-sun shadow-md transition duration-200 ${
              isActive
                ? ""
                : "translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100"
            }`}
          >
            {isActive ? <PlayingBars /> : <LuPlay size={20} fill="currentColor" />}
          </span>
        </span>
        <span
          className={`mt-3 block truncate font-semibold ${isActive ? "text-active" : ""}`}
        >
          <span className="sr-only">Play </span>
          {data.title}
        </span>
        <span className="block truncate text-sm text-muted">
          <span className="sr-only">by </span>
          {data.author}
        </span>
      </button>
    </li>
  );
};

export default SongItem;
