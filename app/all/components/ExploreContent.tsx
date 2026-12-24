"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import type { SongPage, SongSort } from "@/actions/getSongPage";
import Button from "@/components/Button";
import Highlight from "@/components/Highlight";
import { CardGrid } from "@/components/Page";
import SongItem from "@/components/SongItem";
import useOnPlay from "@/hooks/useOnPlay";
import { GENRES, type Genre } from "@/libs/genres";

interface ExploreContentProps {
  firstPage: SongPage;
  sort: SongSort;
  genre?: Genre;
}

const SORT_LABELS: Record<SongSort, string> = {
  newest: "Newest",
  oldest: "Oldest",
  title: "Title A–Z",
  "title-desc": "Title Z–A",
};

const toQuery = (sort: SongSort, genre?: Genre) =>
  new URLSearchParams({ sort, ...(genre && { genre }) }).toString();

const FilterLink: React.FC<{ href: string; active: boolean; children: string }> = ({
  href,
  active,
  children,
}) => (
  <Link
    href={href}
    replace
    scroll={false}
    aria-current={active ? "true" : undefined}
    className={`relative flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-medium transition ${
      active ? "bg-raised text-on-primary" : "bg-raised hover:bg-hover"
    }`}
  >
    {active && <Highlight group="genre" className="rounded-full bg-primary" />}
    <span className="relative">{children}</span>
  </Link>
);

const ExploreContent: React.FC<ExploreContentProps> = ({ firstPage, sort, genre }) => {
  const router = useRouter();
  const [songs, setSongs] = useState(firstPage.songs);
  const [hasMore, setHasMore] = useState(firstPage.hasMore);
  const [nextPage, setNextPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const onPlay = useOnPlay(songs);

  const loadMore = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/songs?${toQuery(sort, genre)}&page=${nextPage}`);
      if (!res.ok) throw new Error();
      const page: SongPage = await res.json();
      // A song added meanwhile shifts the pages, so one can arrive twice.
      setSongs((current) => {
        const seen = new Set(current.map((song) => song.id));
        return [...current, ...page.songs.filter((song) => !seen.has(song.id))];
      });
      setHasMore(page.hasMore);
      setNextPage(nextPage + 1);
    } catch {
      toast.error("Could not load more songs.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Pulled out to the screen edge, so it is clear the row scrolls. */}
      <nav
        aria-label="Genre"
        className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0"
      >
        <FilterLink href={`/all?${toQuery(sort)}`} active={!genre}>
          All
        </FilterLink>
        {GENRES.map((name) => (
          <FilterLink
            key={name}
            href={`/all?${toQuery(sort, name)}`}
            active={name === genre}
          >
            {name}
          </FilterLink>
        ))}
      </nav>

      <div className="my-5 flex items-center gap-2 text-sm">
        <label htmlFor="sort" className="text-muted">
          Sort by
        </label>
        <select
          id="sort"
          value={sort}
          onChange={(event) =>
            router.replace(`/all?${toQuery(event.target.value as SongSort, genre)}`, {
              scroll: false,
            })
          }
          className="min-h-11 rounded-lg border border-line bg-raised px-3 font-medium"
        >
          {Object.entries(SORT_LABELS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {songs.length === 0 ? (
        <p className="text-muted">
          {genre ? `No ${genre} songs yet.` : "No songs available."}
        </p>
      ) : (
        <CardGrid>
          {songs.map((song, index) => (
            <SongItem key={song.id} data={song} onClick={onPlay} eager={index < 2} />
          ))}
        </CardGrid>
      )}

      {hasMore && (
        <div className="mt-8 text-center">
          <Button variant="secondary" onClick={loadMore} disabled={isLoading}>
            {isLoading ? "Loading…" : "Load more"}
          </Button>
        </div>
      )}
    </>
  );
};

export default ExploreContent;
