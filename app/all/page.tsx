import type { Metadata } from "next";
import Link from "next/link";

import getSongPage, { songPageSchema } from "@/actions/getSongPage";
import Page from "@/components/Page";
import { PlayAll } from "@/components/TrackList";
import ExploreContent from "./components/ExploreContent";

export const metadata: Metadata = {
  title: "Explore",
  description: "Every song on Earshot, free to play without an account.",
};

interface ExploreProps {
  searchParams: Promise<{ sort?: string; genre?: string }>;
}

const ExploreAll = async ({ searchParams }: ExploreProps) => {
  const { sort, genre } = songPageSchema.parse(await searchParams);
  const firstPage = await getSongPage({ sort, genre, page: 0 });

  return (
    <Page
      title={genre ?? "Explore"}
      description={
        <>
          Free music from independent artists.{" "}
          <Link href="/credits" className="text-active underline">
            Music credits
          </Link>
        </>
      }
      actions={<PlayAll songs={firstPage.songs} />}
    >
      {/* Keyed so a new filter starts from its own first page. */}
      <ExploreContent
        key={`${sort}:${genre}`}
        firstPage={firstPage}
        sort={sort}
        genre={genre}
      />
    </Page>
  );
};

export default ExploreAll;
