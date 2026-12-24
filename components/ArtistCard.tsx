import Link from "next/link";

import { CardGrid } from "./Page";
import { Artist } from "@/types";

/** Artists have no photos, so their first letter stands in. */
export const ArtistInitial: React.FC<{ name: string; className: string }> = ({
  name,
  className,
}) => (
  <span
    aria-hidden="true"
    className={`flex shrink-0 items-center justify-center rounded-full bg-ring-3 font-wide text-content ${className}`}
  >
    {name.charAt(0).toUpperCase()}
  </span>
);

export const ArtistGrid: React.FC<{ artists: Artist[] }> = ({ artists }) => (
  <CardGrid>
    {artists.map((artist) => (
      <li key={artist.id}>
        <Link
          href={`/artist/${artist.slug}`}
          className="flex items-center gap-x-3 rounded-lg bg-raised p-3 transition hover:bg-hover"
        >
          <ArtistInitial name={artist.name} className="h-12 w-12 text-lg" />
          <span className="min-w-0 truncate font-medium">{artist.name}</span>
        </Link>
      </li>
    ))}
  </CardGrid>
);
