"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LuX } from "react-icons/lu";

import useDebounce from "@/hooks/useDebounce";
import useRecentSearches from "@/hooks/useRecentSearches";
import IconButton from "./IconButton";
import Input from "./Input";

interface SearchInputProps {
  /** The query the page was rendered with, so the field survives a reload. */
  initialValue?: string;
}

const SearchInput: React.FC<SearchInputProps> = ({ initialValue = "" }) => {
  const router = useRouter();
  const [value, setValue] = useState<string>(initialValue);
  const debouncedValue = useDebounce<string>(value, 400);
  const { searches, remember, clear } = useRecentSearches();

  // The effect below runs on mount too. Without this guard, arriving at
  // /search?title=x would immediately push the same URL again.
  const lastPushed = useRef(initialValue);

  useEffect(() => {
    if (debouncedValue === lastPushed.current) return;
    lastPushed.current = debouncedValue;

    router.push(`/search?${new URLSearchParams({ title: debouncedValue })}`);
    remember(debouncedValue);
  }, [debouncedValue, router, remember]);

  const runSearch = (term: string) => {
    setValue(term);
  };

  return (
    <div className="flex flex-col gap-y-3">
      <label htmlFor="catalog-search" className="sr-only">
        Search songs and artists
      </label>
      <Input
        id="catalog-search"
        type="search"
        placeholder="Songs, artists, albums or genres"
        className="max-w-xl"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />

      {searches.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted">Recent</span>
          {searches.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => runSearch(term)}
              className="min-h-9 rounded-full bg-raised px-4 text-sm transition hover:bg-hover"
            >
              {term}
            </button>
          ))}
          <IconButton
            icon={LuX}
            label="Clear recent searches"
            size={16}
            onClick={clear}
          />
        </div>
      )}
    </div>
  );
};

export default SearchInput;
