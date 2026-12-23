"use client";
import { useUser } from "@/hooks/useUser";
import useAuthModal from "@/hooks/useAuthModel";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Song } from "@/types";
import SearchContent from "@/app/search/components/SearchContent";
import debounce from "lodash.debounce";
import Button from "@/components/Button";
import Input from "@/components/Input";
import Chat from "./components/Chat";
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

  const isBlocked = usePlayer((state) => state.isBlocked);
  const setIsPlaying = usePlayer((state) => state.setIsPlaying);
  const { status, messages, listeners, sendChat } = useRoomChannel(roomCode);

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
          if (response.ok) setSongs((await response.json()).songs);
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
      <div className="flex h-full flex-col items-center justify-center gap-y-4 rounded-lg bg-surface p-6 text-center">
        {!isLoading && (
          <>
            <p className="text-content-muted">Log in to join room {roomCode}.</p>
            <Button onClick={openAuth} className="w-fit px-8">
              Log in
            </Button>
          </>
        )}
      </div>
    );
  }

  const statusLabel =
    status === "open"
      ? `Connected · ${listeners} listening`
      : status === "connecting"
        ? "Connecting…"
        : "Disconnected";

  return (
    <div className="flex h-full w-full flex-col gap-y-4 overflow-hidden rounded-lg bg-surface p-4 md:p-6">
      <header className="flex items-center justify-between gap-x-4">
        <h1 className="text-xl font-bold">
          Room <span className="font-mono tracking-widest">{roomCode}</span>
        </h1>
        <p
          role="status"
          className="flex items-center gap-x-2 text-sm text-content-muted"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              status === "open"
                ? "bg-accent"
                : status === "connecting"
                  ? "bg-yellow-500"
                  : "bg-red-500"
            }`}
            aria-hidden="true"
          />
          {statusLabel}
        </p>
      </header>

      {isBlocked && (
        <Button onClick={() => setIsPlaying(true)}>Tap to listen along</Button>
      )}

      <div
        className="flex shrink-0 overflow-hidden rounded-full bg-black"
        role="tablist"
        aria-label="Room sections"
      >
        {(["songs", "chat"] as const).map((tab) => (
          <button
            key={tab}
            role="tab"
            aria-selected={activeTab === tab}
            aria-controls={`room-panel-${tab}`}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 rounded-full py-3 capitalize focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent ${
              activeTab === tab ? "bg-surface-hover" : ""
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {activeTab === "songs" && (
        <div
          id="room-panel-songs"
          role="tabpanel"
          className="flex min-h-0 flex-1 flex-col gap-y-4 overflow-y-auto"
        >
          <label htmlFor="room-song-search" className="sr-only">
            Search for songs
          </label>
          <Input
            id="room-song-search"
            type="search"
            className="shrink-0"
            placeholder="Search for songs"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <SearchContent songs={songs} artists={[]} query={searchQuery} />
        </div>
      )}
      {activeTab === "chat" && (
        <div id="room-panel-chat" role="tabpanel" className="min-h-0 flex-1">
          <Chat messages={messages} sendChat={sendChat} />
        </div>
      )}
    </div>
  );
};

export default Room;
