import type { MetadataRoute } from "next";

import { getURL } from "@/libs/helpers";
import { logger } from "@/libs/logger";
import { createPublicClient } from "@/libs/supabase/public";

// Read on request, because the build has no database.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Through songs, so that artists with only hidden songs stay out.
  const { data, error } = await createPublicClient()
    .from("songs")
    .select("artists!inner(slug)")
    .eq("hidden", false);
  if (error) logger.error(error.message, { scope: "sitemap" });

  const slugs = new Set(data?.map((song) => song.artists.slug));
  return [
    "",
    "all",
    "music-room",
    "credits",
    ...[...slugs].map((s) => `artist/${s}`),
  ].map((path) => ({ url: getURL() + path }));
}
