import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import getPlaylistSongs from "@/actions/getPlaylistSongs";
import Cover from "@/components/Cover";
import Page from "@/components/Page";
import ShareButton from "@/components/ShareButton";
import TrackList, { PlayAll } from "@/components/TrackList";
import { createClient } from "@/libs/supabase/server";
import { OwnerButtons, OwnerTracks } from "./components/OwnerTools";

// Who is asking decides what comes back, so never shared.
export const revalidate = 0;

interface PlaylistPageProps {
  params: Promise<{ id: string }>;
}

/**
 * Row security returns nothing for somebody else's private playlist, so this
 * is also the access check, and it runs before anything reaches the browser.
 */
const loadPlaylist = cache(async (id: string) => {
  const playlistId = Number(id);
  if (!Number.isInteger(playlistId)) return null;

  const supabase = await createClient();
  const [{ data: playlist }, { data: auth }] = await Promise.all([
    supabase.from("playlists").select("*").eq("id", playlistId).maybeSingle(),
    supabase.auth.getUser(),
  ]);
  return playlist && { playlist, isOwner: auth.user?.id === playlist.user_id };
});

export const generateMetadata = async ({
  params,
}: PlaylistPageProps): Promise<Metadata> => {
  const result = await loadPlaylist((await params).id);
  if (!result) return { title: "Playlist not found" };
  const { name, desc } = result.playlist;
  return {
    title: name,
    description: desc || `Listen to ${name} on Earshot.`,
    // Shared by link, not published.
    robots: { index: false },
  };
};

const PlaylistPage = async ({ params }: PlaylistPageProps) => {
  const result = await loadPlaylist((await params).id);
  if (!result) notFound();

  const { playlist, isOwner } = result;
  const songs = await getPlaylistSongs(playlist.id);

  return (
    <Page
      kind={playlist.is_public ? "Public playlist" : "Private playlist"}
      title={playlist.name}
      cover={<Cover item={playlist} sizes="10rem" className="w-28 md:w-40" />}
      description={playlist.desc}
      actions={
        <>
          <PlayAll songs={songs} />
          {playlist.is_public && (
            <ShareButton title={playlist.name} path={`/playlist/${playlist.id}`} />
          )}
          {isOwner && <OwnerButtons playlist={playlist} />}
        </>
      }
    >
      {songs.length === 0 ? (
        <p className="text-muted">
          {isOwner
            ? "This playlist is empty. While a song plays, use “Add to playlist” in the player."
            : "This playlist is empty."}
        </p>
      ) : isOwner ? (
        <OwnerTracks playlistId={playlist.id} songs={songs} />
      ) : (
        <TrackList songs={songs} />
      )}
    </Page>
  );
};

export default PlaylistPage;
