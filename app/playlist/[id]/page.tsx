import type { Metadata } from "next";
import { notFound } from "next/navigation";

import getPlaylistSongs from "@/actions/getPlaylistSongs";
import Cover from "@/components/Cover";
import Page from "@/components/Page";
import TrackList, { PlayAll } from "@/components/TrackList";
import { createClient } from "@/libs/supabase/server";

export const metadata: Metadata = { title: "Playlist" };

// Only its owner can read a playlist, so never shared.
export const revalidate = 0;

interface PlaylistPageProps {
  params: Promise<{ id: string }>;
}

const PlaylistPage = async ({ params }: PlaylistPageProps) => {
  const playlistId = Number((await params).id);
  if (!Number.isInteger(playlistId)) notFound();

  // Row security returns nothing for somebody else's playlist, so this is
  // also the ownership check, and it runs before anything reaches the browser.
  const supabase = await createClient();
  const { data: playlist } = await supabase
    .from("playlists")
    .select("*")
    .eq("id", playlistId)
    .maybeSingle();
  if (!playlist) notFound();

  const songs = await getPlaylistSongs(playlist.id);

  return (
    <Page
      kind="Playlist"
      title={playlist.name}
      cover={<Cover item={playlist} sizes="10rem" className="w-28 md:w-40" />}
      description={playlist.desc}
      actions={songs.length > 0 && <PlayAll songs={songs} />}
    >
      {songs.length > 0 ? (
        <TrackList songs={songs} />
      ) : (
        <p className="text-muted">
          This playlist is empty. While a song plays, use “Add to playlist” in the
          player.
        </p>
      )}
    </Page>
  );
};

export default PlaylistPage;
