"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import usePlayer from "./usePlayer";
import { useSupabaseClient } from "./useSupabase";
import { getNextId } from "@/libs/queue";
import type { TypedSupabaseClient } from "@/providers/SupabaseProvider";
import { Song } from "@/types";

const loaded = new Map<number, Song>();

/** Lists already hold their songs; keeping them saves a request per play. */
export const rememberSongs = (songs: Song[]) =>
  songs.forEach((song) => loaded.set(song.id, song));

/** The song, null if it no longer exists, or undefined if the request failed. */
const loadSong = async (supabase: TypedSupabaseClient, id: number) => {
  const known = loaded.get(id);
  if (known) return known;

  const { data, error } = await supabase
    .from("songs")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) return undefined;
  if (data) loaded.set(id, data);
  return data;
};

/**
 * The song the store says is active, and the one after it. While a new song
 * loads this keeps returning the previous one, so the player does not blink
 * out between tracks.
 */
const useActiveSong = (): { song: Song | null; nextSong: Song | null } => {
  const supabase = useSupabaseClient();
  const activeId = usePlayer((state) => state.activeId);
  const nextId = usePlayer((state) =>
    getNextId(state.order, state.activeId, state.repeat)
  );
  const [song, setSong] = useState<Song | null>(null);
  const [nextSong, setNextSong] = useState<Song | null>(null);

  useEffect(() => {
    if (activeId === undefined) return;
    let cancelled = false;

    loadSong(supabase, activeId).then((result) => {
      if (cancelled) return;
      if (result) return setSong(result);
      // Deleted since it was queued, for example in a queue restored from a
      // previous visit. Skip it quietly.
      if (result === null) return usePlayer.getState().dropMissing(activeId);
      usePlayer.getState().setIsPlaying(false);
      toast.error("Could not load that song.");
    });

    return () => {
      cancelled = true;
    };
  }, [activeId, supabase]);

  // Fetched ahead so the next track can start the moment this one ends.
  useEffect(() => {
    if (nextId === undefined) return;
    let cancelled = false;
    loadSong(supabase, nextId).then((result) => {
      if (!cancelled) setNextSong(result ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [nextId, supabase]);

  return {
    song: activeId === undefined ? null : song,
    nextSong: nextSong?.id === nextId ? nextSong : null,
  };
};

export default useActiveSong;
