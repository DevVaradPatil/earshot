"use client";
import { useUser } from "@/hooks/useUser";
import useAuthModal from "@/hooks/useAuthModel";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Song } from "@/types";
import debounce from "lodash.debounce";

import Button from "@/components/Button";
import Highlight from "@/components/Highlight";
import Input from "@/components/Input";
import Page from "@/components/Page";
import Rings from "@/components/Rings";
import ShareButton from "@/components/ShareButton";
import SignedIn from "@/components/SignedIn";
import SongDisc from "@/components/SongDisc";
import TrackList from "@/components/TrackList";
import Chat from "./components/Chat";
import Reactions from "./components/Reactions";
import useActiveSong from "@/hooks/useActiveSong";
import usePlayer from "@/hooks/usePlayer";
import useRoomChannel from "@/hooks/useRoomChannel";

const Room = () => {
  const pathname = usePathname();
  const roomCode = (pathname!.split("/").pop() || "").toUpperCase();
  const { user, isLoading } = useUser();
  const openAuth = useAuthModal((state) => state.onOpen);
  const [activeTab, setActiveTab] = useState<"songs" | "chat">("songs");
  const [songs, setSongs] = useState<Song[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchedFor, setSearchedFor] = useState("");

  const { song } = useActiveSong();
  const isBlocked = usePlayer((state) => state.isBlocked);
  const setIsPlaying = usePlayer((state) => state.setIsPlaying);
  const { status, messages, listeners, reactions, sendChat, react } =
    useRoomChannel(roomCode);

  useEffect(() => {
    if (!user && !isLoading) openAuth();
  }, [user, isLoading, openAuth]);

  const debouncedSearch = useMemo(
    () =>
      debounce(async (query: string, signal: AbortSignal) => {
        if (query.trim().length < 2) return;
        try {
          const response = await fetch(
            `/api/songs?title=${encodeURIComponent(query)}`,
            { signal }
          );
          if (!response.ok) return;
          setSongs((await response.json()).songs);
          setSearchedFor(query);
        } catch {
          // aborted or offline
        }
      }, 400),
    []
  );

  useEffect(() => {
    const controller = new AbortController();
    debouncedSearch(searchQuery, controller.signal);
    return () => {
      controller.abort();
      debouncedSearch.cancel();
    };
  }, [searchQuery, debouncedSearch]);

  if (!user) {
    return (
      <Page title={`Room ${roomCode}`}>
        <SignedIn prompt="Log in to join this room and listen along.">{null}</SignedIn>
      </Page>
    );
  }

  return (
    <div className="mx-auto flex h-full min-h-[34rem] max-w-7xl flex-col gap-x-10 gap-y-4 px-4 pb-3 md:px-8 lg:flex-row">
      <section
        aria-label="Now playing in this room"
        className="flex shrink-0 flex-col items-center lg:w-96"
      >
        <header className="flex w-full items-center justify-between gap-x-4">
          <div>
            <h1 className="font-wide text-2xl tracking-wider">
              <span className="sr-only">Room </span>
              {roomCode}
            </h1>
            <p role="status" className="text-sm text-muted">
              {status === "open"
                ? `${listeners.length || 1} listening`
                : status === "connecting"
                  ? "Connecting…"
                  : "Not connected"}
            </p>
          </div>
          <ShareButton title="Listen with me on Earshot" path={`/room/${roomCode}`}>
            Invite
          </ShareButton>
        </header>

        <Rings
          people={listeners.map(({ user_id, name }) => ({ id: user_id, name }))}
          reactions={reactions}
          visualize
          className="my-3 w-40 lg:my-5 lg:w-88"
        >
          {song && <SongDisc song={song} sizes="9rem" />}
        </Rings>

        {isBlocked ? (
          <Button onClick={() => setIsPlaying(true)}>Tap to listen along</Button>
        ) : (
          <p className="text-center">
            {song ? (
              <>
                <span className="block font-bold">{song.title}</span>
                <span className="text-muted">{song.author}</span>
              </>
            ) : (
              <span className="text-muted">Pick a song and everyone hears it.</span>
            )}
          </p>
        )}
        <div className="mt-2 lg:mt-5">
          <Reactions onReact={react} />
        </div>
      </section>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-y-2 lg:gap-y-4">
        <div
          className="flex shrink-0 gap-x-1 rounded-full bg-raised p-1"
          role="tablist"
          aria-label="Room sections"
        >
          {(["songs", "chat"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              id={`room-tab-${tab}`}
              aria-selected={activeTab === tab}
              aria-controls={`room-panel-${tab}`}
              onClick={() => setActiveTab(tab)}
              className={`relative min-h-11 flex-1 rounded-full font-medium capitalize transition ${
                activeTab === tab ? "text-on-primary" : "text-muted hover:text-content"
              }`}
            >
              {activeTab === tab && (
                <Highlight group="room-tab" className="rounded-full bg-primary" />
              )}
              <span className="relative">{tab}</span>
            </button>
          ))}
        </div>

        <div
          id={`room-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`room-tab-${activeTab}`}
          className="flex min-h-0 flex-1 flex-col"
        >
          {activeTab === "songs" ? (
            <>
              <label htmlFor="room-song-search" className="sr-only">
                Search for songs
              </label>
              <Input
                id="room-song-search"
                type="search"
                className="shrink-0"
                placeholder="Search for a song to play for everyone"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <div className="mt-3 min-h-0 flex-1 overflow-y-auto px-2">
                <TrackList songs={songs} />
                {searchedFor && songs.length === 0 && (
                  <p className="text-muted">No results for “{searchedFor}”.</p>
                )}
              </div>
            </>
          ) : (
            <Chat messages={messages} sendChat={sendChat} />
          )}
        </div>
      </div>
    </div>
  );
};

export default Room;
