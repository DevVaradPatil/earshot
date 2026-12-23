import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getAudio } from "@/libs/audio";
import usePlayer from "@/hooks/usePlayer";
import useOnPlay from "@/hooks/useOnPlay";
import type { Song } from "@/types";

const song = (id: number) => ({
  id,
  title: `Song ${id}`,
  author: "Artist",
  song_path: `${id}.mp3`,
  image_path: null,
});
const missing = new Set<number>();

const query = () => {
  let id = 0;
  const chain = {
    select: () => chain,
    in: () => Promise.resolve({ data: [], error: null }),
    eq: (_column: string, value: number) => ((id = value), chain),
    maybeSingle: () =>
      Promise.resolve({ data: missing.has(id) ? null : song(id), error: null }),
  };
  return chain;
};
const client = {
  from: query,
  storage: {
    from: () => ({
      getPublicUrl: (path: string) => ({
        data: { publicUrl: `https://cdn.test/${path}` },
      }),
    }),
  },
};
vi.mock("@/hooks/useSupabase", () => ({ useSupabaseClient: () => client }));
vi.mock("@/hooks/useRecordPlay", () => ({ default: () => {} }));
vi.mock("./LikeButton", () => ({ default: () => null }));
vi.mock("./AddToPlaylist", () => ({ default: () => null }));

const Player = (await import("./Player")).default;

/** jsdom has no media playback, so this is the smallest believable device. */
const audio = getAudio();
let paused = true;
let blocked = false;
const play = vi.fn(() => {
  if (blocked) return Promise.reject(new DOMException("tap first", "NotAllowedError"));
  if (paused) {
    paused = false;
    audio.dispatchEvent(new Event("play"));
  }
  return Promise.resolve();
});
Object.defineProperties(audio, {
  paused: { get: () => paused },
  duration: { get: () => 180 },
  currentTime: { value: 0, writable: true },
  play: { value: play },
  pause: {
    value: () => {
      if (paused) return;
      paused = true;
      audio.dispatchEvent(new Event("pause"));
    },
  },
});
const reachEnd = () =>
  act(async () => {
    paused = true;
    audio.currentTime = 180;
    audio.dispatchEvent(new Event("ended"));
  });
const tick = (seconds: number) =>
  act(async () => {
    audio.currentTime = seconds;
    audio.dispatchEvent(new Event("timeupdate"));
  });

const start = async (id: number, ids: number[]) => {
  render(<Player />);
  await act(async () => usePlayer.getState().playFrom(id, ids));
  await waitFor(() => expect(audio.src).toBe(`https://cdn.test/${id}.mp3`));
};

describe("Player", () => {
  beforeEach(() => {
    paused = true;
    blocked = false;
    missing.clear();
    delete audio.dataset.songId;
    audio.currentTime = 0;
    usePlayer.getState().reset();
    usePlayer.setState({ volume: 1, volumeBeforeMute: 1 });
    play.mockClear();
  });

  it("plays the chosen song without needing an account", async () => {
    const Picker = () => {
      const onPlay = useOnPlay([song(1), song(2)] as unknown as Song[]);
      return <button onClick={() => onPlay(2)}>pick</button>;
    };
    render(
      <>
        <Picker />
        <Player />
      </>
    );
    await userEvent.click(screen.getByText("pick"));
    await waitFor(() => expect(audio.src).toBe("https://cdn.test/2.mp3"));
    expect(paused).toBe(false);
  });

  it("replays the song under repeat-one", async () => {
    await start(1, [1, 2]);
    usePlayer.setState({ repeat: "one" });
    play.mockClear();

    await reachEnd();
    expect(audio.src).toBe("https://cdn.test/1.mp3");
    expect(audio.currentTime).toBeLessThan(1);
    expect(play).toHaveBeenCalled();
    expect(paused).toBe(false);
  });

  it("replays a one-song queue under repeat-all", async () => {
    await start(1, [1]);
    usePlayer.setState({ repeat: "all" });
    await reachEnd();
    expect(audio.currentTime).toBeLessThan(1);
    expect(paused).toBe(false);
  });

  it("moves to the next song at the end, from the beginning", async () => {
    await start(1, [1, 2]);
    // A seek in one song must not carry into the next.
    await act(async () => usePlayer.getState().requestSeek(60));
    expect(audio.currentTime).toBeGreaterThanOrEqual(60);
    audio.currentTime = 0;

    await reachEnd();
    audio.currentTime = 0;
    await waitFor(() => expect(audio.src).toBe("https://cdn.test/2.mp3"));
    expect(audio.currentTime).toBe(0);
    expect(paused).toBe(false);
  });

  it("stops at the end of the queue", async () => {
    await start(2, [1, 2]);
    await reachEnd();
    expect(usePlayer.getState().isPlaying).toBe(false);
  });

  it("skips songs that no longer exist", async () => {
    missing.add(7);
    render(<Player />);
    await act(async () => usePlayer.getState().playFrom(7, [7, 2]));
    await waitFor(() => expect(audio.src).toBe("https://cdn.test/2.mp3"));
    expect(usePlayer.getState().order).toEqual([2]);
  });

  it("reports blocked sound instead of pretending to play", async () => {
    blocked = true;
    await start(1, [1]);
    await waitFor(() => expect(usePlayer.getState().isBlocked).toBe(true));
    expect(usePlayer.getState().isPlaying).toBe(false);
  });

  it("follows a pause that came from outside the app", async () => {
    await start(1, [1]);
    await act(async () => audio.pause());
    expect(usePlayer.getState().isPlaying).toBe(false);
  });

  it("lets Space press a focused button, and toggles playback otherwise", async () => {
    await start(1, [1, 2]);
    screen.getByRole("button", { name: "Shuffle" }).focus();
    await userEvent.keyboard(" ");
    expect(usePlayer.getState().isShuffled).toBe(true);
    expect(usePlayer.getState().isPlaying).toBe(true);

    (document.activeElement as HTMLElement).blur();
    await userEvent.keyboard(" ");
    expect(usePlayer.getState().isPlaying).toBe(false);
  });

  it("moves five seconds per arrow key, on the seek bar and off it", async () => {
    await start(1, [1]);
    await tick(60);
    await act(async () => usePlayer.getState().setIsPlaying(false));

    screen.getByRole("slider", { name: "Seek" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(audio.currentTime).toBe(65);

    (document.activeElement as HTMLElement).blur();
    await userEvent.keyboard("{ArrowLeft}");
    expect(audio.currentTime).toBe(60);
  });

  it("has a volume slider that works from the keyboard", async () => {
    await start(1, [1]);
    screen.getByRole("slider", { name: "Volume" }).focus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(audio.volume).toBeCloseTo(0.95);

    await userEvent.click(screen.getByRole("button", { name: "Mute" }));
    expect(audio.muted).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Unmute" }));
    expect(audio.volume).toBeCloseTo(0.95);
  });
});
