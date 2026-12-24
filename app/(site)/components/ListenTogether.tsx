"use client";

import { LuPlay } from "react-icons/lu";

import Cover from "@/components/Cover";
import Rings from "@/components/Rings";
import RoomForm from "@/components/RoomForm";
import useOnPlay from "@/hooks/useOnPlay";
import { Song } from "@/types";

/** The banner on the home page: what Earshot is for, and a way in. */
const ListenTogether: React.FC<{ songs: Song[] }> = ({ songs }) => {
  const onPlay = useOnPlay(songs);
  const [newest] = songs;

  return (
    <section className="flex flex-col items-center gap-8 md:flex-row md:justify-between">
      <div className="w-full md:max-w-lg">
        <h1 className="font-wide text-4xl leading-none text-balance md:text-5xl lg:text-6xl">
          Come within earshot
        </h1>
        <p className="mt-4 mb-6 text-lg text-muted">
          Start a room and share the code. Everyone in it hears the same song at the
          same time.
        </p>
        <RoomForm />
      </div>
      <Rings visualize className="hidden w-72 shrink-0 lg:block xl:w-96">
        {newest && (
          <button
            type="button"
            onClick={() => onPlay(newest.id)}
            aria-label={`Play ${newest.title} by ${newest.author}`}
            className="group relative block h-full w-full overflow-hidden rounded-full"
          >
            <Cover item={newest} sizes="9rem" className="h-full rounded-full" />
            <span className="absolute inset-0 m-auto flex h-14 w-14 items-center justify-center rounded-full bg-sun transition group-hover:scale-110">
              <LuPlay size={26} fill="currentColor" aria-hidden="true" />
            </span>
          </button>
        )}
      </Rings>
    </section>
  );
};

export default ListenTogether;
