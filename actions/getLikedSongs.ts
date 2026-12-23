import { Song } from "@/types";
import { createClient } from "@/libs/supabase/server";
import { logger } from "@/libs/logger";

const getLikedSongs = async (): Promise<Song[]> => {
  const supabase = await createClient();

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) {
    return [];
  }

  const { data, error } = await supabase
    .from("liked_songs")
    // Inner join: a hidden song is unreadable, so its like is left out.
    .select("*, songs!inner(*)")
    .eq("user_id", session.user.id)
    .order("created_at", { ascending: false });
  if (error) {
    logger.error("Query failed", { scope: "getLikedSongs" }, error);
    return [];
  }

  if (!data) {
    return [];
  }

  return data.map((item) => ({
    ...item.songs,
  }));
};

export default getLikedSongs;
