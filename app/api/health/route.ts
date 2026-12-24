import { NextResponse } from "next/server";

import { logger } from "@/libs/logger";
import { getLibraryUrl } from "@/libs/media";
import { createPublicClient } from "@/libs/supabase/public";

export const dynamic = "force-dynamic";

/**
 * Checks the database and the music host. vercel.json calls it every day,
 * which also keeps Supabase from pausing the free database after a quiet week.
 */
export async function GET() {
  const { data: song, error } = await createPublicClient()
    .from("songs")
    .select("song_path")
    .like("song_path", "library/%")
    .limit(1)
    .maybeSingle();

  const music =
    !!song &&
    (await fetch(getLibraryUrl(song.song_path)!, {
      headers: { Range: "bytes=0-99" },
      signal: AbortSignal.timeout(5000),
    }).then(
      (response) => response.ok,
      () => false
    ));

  const checks = { database: !error, music };
  const healthy = checks.database && checks.music;
  if (!healthy)
    logger.error("Health check failed", { scope: "health", ...checks }, error);
  return NextResponse.json(checks, { status: healthy ? 200 : 503 });
}
