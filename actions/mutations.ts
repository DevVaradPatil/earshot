"use server";

import { updateTag } from "next/cache";
import { z } from "zod";

import { createClient } from "@/libs/supabase/server";
import { CACHE_TAGS } from "@/libs/cacheTags";
import { logger } from "@/libs/logger";
import { playlistFormSchema, songFormSchema } from "@/libs/uploadValidation";

/**
 * Server Actions for every write the app performs.
 *
 * Mutations previously ran as inline Supabase calls from client components,
 * which meant validation lived only in the browser and could be skipped
 * entirely by anyone talking to PostgREST directly. RLS was the sole
 * protection. These actions re-check the session and re-validate the input on
 * the server, so the rules hold regardless of what the client does.
 *
 * File uploads deliberately stay client-side, going straight from the browser
 * to Supabase Storage. Routing a 20MB audio file through a Server Action would
 * push it through the serverless function body, which is capped well below
 * that on Vercel. Only the resulting metadata comes through here.
 */

export interface ActionError {
  error: string;
}

const failed = (message: string): ActionError => ({ error: message });

/** Logs the database's own message and gives the user a readable one. */
const dbFailed = (
  scope: string,
  error: { message: string; code?: string } | null,
  message = "Something went wrong. Please try again."
): ActionError => {
  // The database's rate limit, written for the person to read.
  if (error?.code === "PT429") return failed(error.message);
  logger.error(error?.message ?? "No row returned", { scope, code: error?.code });
  return failed(message);
};

/** Resolves the caller's verified user, or an error to return. */
const requireUser = async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { supabase, user: null as null };
  return { supabase, user };
};

// ---------------------------------------------------------------------------
// Likes
// ---------------------------------------------------------------------------

export const toggleLike = async (
  songId: number
): Promise<{ liked: boolean } | ActionError> => {
  if (!Number.isInteger(songId)) return failed("Invalid song.");

  const { supabase, user } = await requireUser();
  if (!user) return failed("You must be signed in.");

  const { data: existing } = await supabase
    .from("liked_songs")
    .select("song_id")
    .eq("user_id", user.id)
    .eq("song_id", songId)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from("liked_songs")
      .delete()
      .eq("user_id", user.id)
      .eq("song_id", songId);
    if (error) return dbFailed("toggleLike", error);
    return { liked: false };
  }

  const { error } = await supabase
    .from("liked_songs")
    .insert({ user_id: user.id, song_id: songId });
  if (error) return dbFailed("toggleLike", error);
  return { liked: true };
};

// ---------------------------------------------------------------------------
// Playlist membership
// ---------------------------------------------------------------------------

export const togglePlaylistSong = async (
  playlistId: number,
  songId: number
): Promise<{ added: boolean } | ActionError> => {
  if (!Number.isInteger(playlistId) || !Number.isInteger(songId)) {
    return failed("Invalid playlist or song.");
  }

  const { supabase, user } = await requireUser();
  if (!user) return failed("You must be signed in.");

  // Ownership is checked here as well as by RLS. RLS would reject the write
  // anyway, but this returns a comprehensible message instead of a policy
  // violation.
  const { data: playlist } = await supabase
    .from("playlists")
    .select("id")
    .eq("id", playlistId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!playlist) return failed("Playlist not found.");

  const { data: existing } = await supabase
    .from("playlist_songs")
    .select("song_id")
    .eq("playlist_id", playlistId)
    .eq("song_id", songId)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from("playlist_songs")
      .delete()
      .eq("playlist_id", playlistId)
      .eq("song_id", songId);
    if (error) return dbFailed("togglePlaylistSong", error);
    return { added: false };
  }

  const { data: last } = await supabase
    .from("playlist_songs")
    .select("position")
    .eq("playlist_id", playlistId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await supabase.from("playlist_songs").insert({
    playlist_id: playlistId,
    song_id: songId,
    position: (last?.position ?? -1) + 1,
  });
  if (error) return dbFailed("togglePlaylistSong", error);
  return { added: true };
};

// ---------------------------------------------------------------------------
// Playlists
// ---------------------------------------------------------------------------

const idSchema = z.number().int().positive();

const playlistSchema = playlistFormSchema.extend({
  /** Present when editing. */
  id: idSchema.optional(),
  isPublic: z.boolean().default(false),
  /** Left out to keep the cover as it is. */
  imagePath: z.string().trim().min(1).optional(),
});

export const savePlaylist = async (
  input: z.input<typeof playlistSchema>
): Promise<{ id: number } | ActionError> => {
  const parsed = playlistSchema.safeParse(input);
  if (!parsed.success) return failed(parsed.error.issues[0].message);

  const { supabase, user } = await requireUser();
  if (!user) return failed("You must be signed in.");

  const { id, name, desc, isPublic, imagePath } = parsed.data;
  if (imagePath && !imagePath.startsWith(`${user.id}/`)) return failed("Invalid file.");

  const values = {
    name,
    desc,
    is_public: isPublic,
    ...(imagePath && { image_path: imagePath }),
  };
  const playlists = supabase.from("playlists");
  const { data, error } = await (
    id
      ? playlists.update(values).eq("id", id).eq("user_id", user.id)
      : playlists.insert({ ...values, user_id: user.id, song_ids: [] })
  )
    .select("id")
    .single();

  if (error || !data) return dbFailed("savePlaylist", error);
  return { id: data.id };
};

export const deletePlaylist = async (
  playlistId: number
): Promise<{ deleted: true } | ActionError> => {
  if (!idSchema.safeParse(playlistId).success) return failed("Invalid playlist.");

  const { supabase, user } = await requireUser();
  if (!user) return failed("You must be signed in.");

  const { data, error } = await supabase
    .from("playlists")
    .delete()
    .eq("id", playlistId)
    .eq("user_id", user.id)
    .select("image_path")
    .maybeSingle();
  if (error) return dbFailed("deletePlaylist", error);
  if (!data) return failed("Playlist not found.");

  await removeOwnFile(supabase, user.id, "images", data.image_path);
  return { deleted: true };
};

// ---------------------------------------------------------------------------
// Songs
// ---------------------------------------------------------------------------

/** Best effort: a file left behind is untidy, a song without one is broken. */
const removeOwnFile = async (
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  bucket: "songs" | "images",
  path: string | null
) => {
  if (!path?.startsWith(`${userId}/`)) return;
  const { error } = await supabase.storage.from(bucket).remove([path]);
  if (error) logger.error(error.message, { scope: "removeOwnFile", bucket });
};

const songSchema = songFormSchema.extend({
  songPath: z.string().trim().min(1),
  imagePath: z.string().trim().min(1).nullable(),
  durationSeconds: z.number().int().positive().max(86_400).nullable(),
});

export const createSong = async (
  input: z.input<typeof songSchema>
): Promise<{ id: number } | ActionError> => {
  const parsed = songSchema.safeParse(input);
  if (!parsed.success) return failed(parsed.error.issues[0].message);

  const { supabase, user } = await requireUser();
  if (!user) return failed("You must be signed in.");

  const { title, author, genre, songPath, imagePath, durationSeconds } = parsed.data;
  const ownFolder = `${user.id}/`;
  if (
    !songPath.startsWith(ownFolder) ||
    (imagePath !== null && !imagePath.startsWith(ownFolder))
  ) {
    return failed("Invalid file.");
  }

  const { data, error } = await supabase
    .from("songs")
    .insert({
      user_id: user.id,
      title,
      author,
      genre,
      song_path: songPath,
      image_path: imagePath,
      duration_seconds: durationSeconds,
    })
    .select("id")
    .single();

  if (error || !data) return dbFailed("createSong", error);

  // The catalog is cached across every visitor, so the upload has to bust it.
  updateTag(CACHE_TAGS.songs);
  return { id: data.id };
};

export const updateSong = async (
  songId: number,
  input: z.input<typeof songFormSchema>
): Promise<{ id: number } | ActionError> => {
  const parsed = songFormSchema.safeParse(input);
  if (!parsed.success) return failed(parsed.error.issues[0].message);
  if (!idSchema.safeParse(songId).success) return failed("Invalid song.");

  const { supabase, user } = await requireUser();
  if (!user) return failed("You must be signed in.");

  const { data, error } = await supabase
    .from("songs")
    .update(parsed.data)
    .eq("id", songId)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle();
  if (error) return dbFailed("updateSong", error);
  if (!data) return failed("Song not found.");

  updateTag(CACHE_TAGS.songs);
  return { id: data.id };
};

export const deleteSong = async (
  songId: number
): Promise<{ deleted: true } | ActionError> => {
  if (!idSchema.safeParse(songId).success) return failed("Invalid song.");

  const { supabase, user } = await requireUser();
  if (!user) return failed("You must be signed in.");

  const { data, error } = await supabase
    .from("songs")
    .delete()
    .eq("id", songId)
    .eq("user_id", user.id)
    .select("song_path, image_path")
    .maybeSingle();
  if (error) return dbFailed("deleteSong", error);
  if (!data) return failed("Song not found.");

  await removeOwnFile(supabase, user.id, "songs", data.song_path);
  await removeOwnFile(supabase, user.id, "images", data.image_path);
  updateTag(CACHE_TAGS.songs);
  return { deleted: true };
};

// ---------------------------------------------------------------------------
// Follows
// ---------------------------------------------------------------------------

export const toggleFollow = async (
  artistId: number
): Promise<{ following: boolean } | ActionError> => {
  if (!Number.isInteger(artistId)) return failed("Invalid artist.");

  const { supabase, user } = await requireUser();
  if (!user) return failed("You must be signed in.");

  const { data: existing } = await supabase
    .from("follows")
    .select("artist_id")
    .eq("user_id", user.id)
    .eq("artist_id", artistId)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from("follows")
      .delete()
      .eq("user_id", user.id)
      .eq("artist_id", artistId);
    if (error) return dbFailed("toggleFollow", error);
    return { following: false };
  }

  const { error } = await supabase
    .from("follows")
    .insert({ user_id: user.id, artist_id: artistId });
  if (error) return dbFailed("toggleFollow", error);
  return { following: true };
};
