"use client";

import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import type { SongPage, SongSort } from "@/actions/getSongPage";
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
    className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
      active
        ? "bg-accent text-black"
        : "bg-surface-hover text-content hover:bg-surface-raised"
    }`}
  >
    {children}
  </Link>
);

const ExploreContent: React.FC<ExploreContentProps> = ({ firstPage, sort, genre }) => {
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
    <div className="mt-0 md:mt-4">
      <nav
        aria-label="Genre"
        className="flex gap-2 overflow-x-auto p-1 [scrollbar-width:none]"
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
      <nav
        aria-label="Sort"
        className="mt-2 flex gap-2 overflow-x-auto p-1 [scrollbar-width:none]"
      >
        {(Object.keys(SORT_LABELS) as SongSort[]).map((key) => (
          <FilterLink
            key={key}
            href={`/all?${toQuery(key, genre)}`}
            active={key === sort}
          >
            {SORT_LABELS[key]}
          </FilterLink>
        ))}
      </nav>

      {songs.length === 0 ? (
        <p className="mt-6 text-content-muted">
          {genre ? `No ${genre} songs yet.` : "No songs available."}
        </p>
      ) : (
        <div className="grid mt-4 grid-cols-2 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
          {songs.map((item, index) => (
            <SongItem key={item.id} onClick={onPlay} data={item} index={index} />
          ))}
        </div>
      )}

      {hasMore && (
        <button
          onClick={loadMore}
          disabled={isLoading}
          className="mx-auto mt-6 block rounded-full bg-white px-6 py-3 font-semibold text-black transition hover:opacity-80 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
        >
          {isLoading ? "Loading…" : "Load more"}
        </button>
      )}
    </div>
  );
};

export default ExploreContent;
