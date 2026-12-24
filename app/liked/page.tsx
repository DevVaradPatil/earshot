import type { Metadata } from "next";

import getLikedSongs from "@/actions/getLikedSongs";
import Page from "@/components/Page";
import SignedIn from "@/components/SignedIn";
import TrackList, { PlayAll } from "@/components/TrackList";

export const metadata: Metadata = { title: "Liked songs", robots: { index: false } };

// The visitor's own likes, so never shared.
export const revalidate = 0;

const Liked = async () => {
  const songs = await getLikedSongs();
  return (
    <Page title="Liked songs" actions={songs.length > 0 && <PlayAll songs={songs} />}>
      <SignedIn>
        {songs.length > 0 ? (
          <TrackList songs={songs} />
        ) : (
          <p className="text-muted">
            Nothing here yet. Press the heart next to a song to save it.
          </p>
        )}
      </SignedIn>
    </Page>
  );
};

export default Liked;
