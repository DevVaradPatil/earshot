import Link from "next/link";

import { GENRES } from "@/libs/genres";

const SHADES = ["bg-ring-1", "bg-ring-2", "bg-ring-3"];

/** Every genre as a tile. Its corner of sound spreads out under the pointer. */
const GenreTiles = () => (
  <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
    {GENRES.map((genre, index) => (
      <li key={genre}>
        <Link
          href={`/all?genre=${encodeURIComponent(genre)}`}
          className={`group relative flex h-20 items-end overflow-hidden rounded-xl p-4 text-lg font-bold transition active:scale-97 md:h-24 ${SHADES[index % 3]}`}
        >
          <span aria-hidden="true">
            <span className="absolute -top-10 -right-10 h-28 w-28 rounded-full bg-surface/35 transition duration-500 ease-out group-hover:scale-170" />
            <span className="absolute -top-6 -right-6 h-16 w-16 rounded-full bg-sun transition duration-300 ease-out group-hover:scale-125" />
          </span>
          <span className="relative">{genre}</span>
        </Link>
      </li>
    ))}
  </ul>
);

export default GenreTiles;
