import Header from "@/components/Header";
import SongCredit from "@/components/SongCredit";
import { logger } from "@/libs/logger";
import { createPublicClient } from "@/libs/supabase/public";

const Credits = async () => {
  // ponytail: PostgREST returns at most 1000 rows; page this past that.
  const { data: songs, error } = await createPublicClient()
    .from("songs")
    .select("*")
    .not("license", "is", null)
    .order("author")
    .order("title");
  if (error) {
    logger.error(error.message, { scope: "credits" });
    throw new Error("Could not load the credits.");
  }

  return (
    <div className="bg-surface rounded-lg h-full w-full overflow-hidden overflow-y-auto">
      <Header className="from-bg-surface">
        <h1 className="text-white text-3xl font-semibold">Music credits</h1>
      </Header>
      <div className="px-6 pb-6">
        <p className="max-w-prose text-content-muted">
          These artists share their music under open licences. Each file was converted
          to a smaller MP3, and nothing else was changed.
        </p>
        <ul className="mt-6 grid gap-x-8 gap-y-4 md:grid-cols-2">
          {songs.map((song) => (
            <li key={song.id} className="min-w-0">
              <p className="truncate text-white">
                {song.title}{" "}
                <span className="text-content-muted">by {song.author}</span>
              </p>
              <SongCredit song={song} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default Credits;
