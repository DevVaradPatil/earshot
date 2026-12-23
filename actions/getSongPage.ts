import { unstable_cache } from "next/cache";
import { z } from "zod";

import { CACHE_TAGS, CACHE_TTL_SECONDS } from "@/libs/cacheTags";
import { GENRES } from "@/libs/genres";
import { logger } from "@/libs/logger";
import { createPublicClient } from "@/libs/supabase/public";
import { Song } from "@/types";

const PAGE_SIZE = 48;

const SORTS = {
  newest: { column: "created_at", ascending: false },
  oldest: { column: "created_at", ascending: true },
  title: { column: "title", ascending: true },
  "title-desc": { column: "title", ascending: false },
} as const;

export type SongSort = keyof typeof SORTS;

/** Anything unrecognised falls back to a default rather than an error page. */
export const songPageSchema = z.object({
  sort: z.enum(["newest", "oldest", "title", "title-desc"]).catch("newest"),
  genre: z.enum(GENRES).optional().catch(undefined),
  page: z.coerce.number().int().min(0).max(1000).catch(0),
});

export interface SongPage {
  songs: Song[];
  hasMore: boolean;
}

/** One page of the public catalogue. Cached: it is the same for everyone. */
const getSongPage = unstable_cache(
  async ({ sort, genre, page }: z.output<typeof songPageSchema>): Promise<SongPage> => {
    const { column, ascending } = SORTS[sort];
    const from = page * PAGE_SIZE;

    let query = createPublicClient().from("songs").select("*");
    if (genre) query = query.eq("genre", genre);

    // One row more than a page, to know whether another page exists. The id
    // breaks ties, so a song cannot appear on two pages.
    const { data, error } = await query
      .order(column, { ascending })
      .order("id", { ascending })
      .range(from, from + PAGE_SIZE);

    if (error) {
      logger.error(error.message, { scope: "getSongPage" });
      return { songs: [], hasMore: false };
    }
    return { songs: data.slice(0, PAGE_SIZE), hasMore: data.length > PAGE_SIZE };
  },
  ["song-page"],
  { tags: [CACHE_TAGS.songs], revalidate: CACHE_TTL_SECONDS }
);

export default getSongPage;
