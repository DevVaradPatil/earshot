import Link from "next/link";

import getFollowedArtists from "@/actions/getFollowedArtists";
import getPlaylists from "@/actions/getPlaylists";
import getRecentlyPlayed from "@/actions/getRecentlyPlayed";
import getSongs from "@/actions/getSongs";
import { ArtistGrid } from "@/components/ArtistCard";
import { CardGrid, Section } from "@/components/Page";
import PlaylistCard from "@/components/PlaylistCard";
import GenreTiles from "./components/GenreTiles";
import ListenTogether from "./components/ListenTogether";
import SongGrid from "./components/SongGrid";

export default async function Home() {
  const [songs, playlists, recentlyPlayed, followedArtists] = await Promise.all([
    getSongs(),
    getPlaylists(),
    getRecentlyPlayed(),
    getFollowedArtists(),
  ]);

  // Songs arrive a release at a time, so without this the row repeats itself.
  const artists = new Set<string>();
  const oneEach = songs.filter(
    ({ author }) => !artists.has(author) && artists.add(author)
  );

  return (
    <div className="page-in mx-auto w-full max-w-7xl px-4 pt-4 pb-12 md:px-8">
      <ListenTogether songs={songs} />

      {recentlyPlayed.length > 0 && (
        <Section title="Recently played">
          <SongGrid songs={recentlyPlayed} limit={6} />
        </Section>
      )}
      {playlists.length > 0 && (
        <Section title="Your playlists">
          <CardGrid>
            {playlists.slice(0, 6).map((playlist) => (
              <PlaylistCard key={playlist.id} data={playlist} />
            ))}
          </CardGrid>
        </Section>
      )}
      {followedArtists.length > 0 && (
        <Section title="Artists you follow">
          <ArtistGrid artists={followedArtists} />
        </Section>
      )}
      <Section
        title="New in the library"
        href={
          <Link
            href="/all"
            className="inline-flex min-h-11 items-center font-medium text-active underline"
          >
            Explore all
          </Link>
        }
      >
        {songs.length > 0 ? (
          <SongGrid songs={oneEach} limit={12} />
        ) : (
          <p className="text-muted">The library could not be loaded. Try again soon.</p>
        )}
      </Section>
      <Section title="Browse by genre">
        <GenreTiles />
      </Section>
    </div>
  );
}
