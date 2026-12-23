import { NextRequest, NextResponse } from "next/server";

import getSongPage, { songPageSchema, type SongPage } from "@/actions/getSongPage";
import searchCatalog from "@/actions/searchCatalog";

/** Further pages for the Explore list, or a search when `title` is given. */
export async function GET(req: NextRequest) {
  const { title, ...params } = Object.fromEntries(req.nextUrl.searchParams);
  if (title) {
    const { songs } = await searchCatalog(title);
    return NextResponse.json<SongPage>({ songs, hasMore: false });
  }
  return NextResponse.json(await getSongPage(songPageSchema.parse(params)));
}
