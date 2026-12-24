import type { Metadata } from "next";

import Page from "@/components/Page";
import SongCredit from "@/components/SongCredit";
import { logger } from "@/libs/logger";
import { createPublicClient } from "@/libs/supabase/public";

export const metadata: Metadata = { title: "Music credits" };

const Credits = async () => {
  // ponytail: PostgREST returns at most 1000 rows; page this past that.
  const { data: songs, error } = await createPublicClient()
    .from("songs")
    .select("*")
    .not("license", "is", null)
    .order("author")
    .order("title");
  if (error) {
    logger.error(error.message, { scope: "credits" });
    throw new Error("Could not load the credits.");
  }

  return (
    <Page
      title="Music credits"
      description="These artists share their music under open licences. Each file was converted to a smaller MP3, and nothing else was changed."
    >
      <ul className="grid gap-x-8 gap-y-4 md:grid-cols-2">
        {songs.map((song) => (
          <li key={song.id} className="min-w-0">
            <p className="truncate">
              {song.title} <span className="text-muted">by {song.author}</span>
            </p>
            <SongCredit song={song} />
          </li>
        ))}
      </ul>
    </Page>
  );
};

export default Credits;
