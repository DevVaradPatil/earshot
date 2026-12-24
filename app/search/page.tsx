import type { Metadata } from "next";

import searchCatalog from "@/actions/searchCatalog";
import { ArtistGrid } from "@/components/ArtistCard";
import Page, { Section } from "@/components/Page";
import SearchInput from "@/components/SearchInput";
import TrackList from "@/components/TrackList";

export const metadata: Metadata = { title: "Search" };

interface SearchProps {
  searchParams: Promise<{ title?: string }>;
}

const Search = async ({ searchParams }: SearchProps) => {
  const { title = "" } = await searchParams;
  const { songs, artists } = await searchCatalog(title);

  return (
    <Page title="Search">
      <SearchInput initialValue={title} />
      {songs.length === 0 && artists.length === 0 && (
        <p className="mt-8 text-muted">
          No results for “{title}”. Check the spelling, or try a genre such as jazz.
        </p>
      )}
      {artists.length > 0 && (
        <Section title="Artists">
          <ArtistGrid artists={artists} />
        </Section>
      )}
      {songs.length > 0 && (
        <Section title={title ? "Songs" : "New songs"}>
          <TrackList songs={songs} />
        </Section>
      )}
    </Page>
  );
};

export default Search;
