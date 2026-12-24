import type { Metadata } from "next";

import getSongsByUserId from "@/actions/getSongsByUserId";
import Page from "@/components/Page";
import SignedIn from "@/components/SignedIn";
import { PlayAll } from "@/components/TrackList";
import UploadButton from "./components/UploadButton";
import UploadList from "./components/UploadList";

export const metadata: Metadata = { title: "Your uploads", robots: { index: false } };

// The visitor's own uploads, so never shared.
export const revalidate = 0;

const Library = async () => {
  const songs = await getSongsByUserId();
  return (
    <Page
      title="Your uploads"
      actions={
        <>
          <PlayAll songs={songs} />
          <UploadButton />
        </>
      }
    >
      <SignedIn>
        {songs.length > 0 ? (
          <UploadList songs={songs} />
        ) : (
          <p className="text-muted">Songs you upload show up here.</p>
        )}
      </SignedIn>
    </Page>
  );
};

export default Library;
