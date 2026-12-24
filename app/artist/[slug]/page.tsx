import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import getArtist from "@/actions/getArtist";
import { ArtistInitial } from "@/components/ArtistCard";
import FollowButton from "@/components/FollowButton";
import Page from "@/components/Page";
import TrackList, { PlayAll } from "@/components/TrackList";

// Whether the visitor follows the artist is personal, so never shared.
export const revalidate = 0;

interface ArtistPageProps {
  params: Promise<{ slug: string }>;
}

// Once per request: the title and the page need the same data.
const loadArtist = cache(getArtist);

export const generateMetadata = async ({
  params,
}: ArtistPageProps): Promise<Metadata> => {
  const result = await loadArtist((await params).slug);
  if (!result) return { title: "Artist not found" };
  const { name } = result.artist;
  return { title: name, description: `Listen to ${name} on Earshot, free.` };
};

const ArtistPage = async ({ params }: ArtistPageProps) => {
  const result = await loadArtist((await params).slug);
  if (!result) notFound();

  const { artist, songs, followerCount, isFollowing } = result;

  return (
    <Page
      kind="Artist"
      title={artist.name}
      cover={
        <ArtistInitial
          name={artist.name}
          className="h-28 w-28 text-5xl md:h-40 md:w-40"
        />
      }
      description={`${songs.length} ${songs.length === 1 ? "song" : "songs"}`}
      actions={
        <>
          <PlayAll songs={songs} />
          <FollowButton
            artistId={artist.id}
            artistName={artist.name}
            initialIsFollowing={isFollowing}
            initialFollowerCount={followerCount}
          />
        </>
      }
    >
      <TrackList songs={songs} />
    </Page>
  );
};

export default ArtistPage;
