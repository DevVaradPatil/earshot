import Link from "next/link";

import getSongPage, { songPageSchema } from "@/actions/getSongPage";
import Header from "@/components/Header";
import ExploreContent from "./components/ExploreContent";

interface ExploreProps {
  searchParams: Promise<{ sort?: string; genre?: string }>;
}

const ExploreAll = async ({ searchParams }: ExploreProps) => {
  const { sort, genre } = songPageSchema.parse(await searchParams);
  const firstPage = await getSongPage({ sort, genre, page: 0 });

  return (
    <div className="bg-surface rounded-lg h-full w-full overflow-hidden overflow-y-auto">
      <Header className="from-bg-surface">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h1 className="text-white text-3xl font-semibold">Explore All Songs</h1>
          <Link
            href="/credits"
            className="rounded text-sm text-content-muted underline hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Music credits
          </Link>
        </div>
      </Header>
      <div className="px-3 md:px-6 pb-6">
        {/* Keyed so a new filter starts from its own first page. */}
        <ExploreContent
          key={`${sort}:${genre}`}
          firstPage={firstPage}
          sort={sort}
          genre={genre}
        />
      </div>
    </div>
  );
};

export default ExploreAll;
