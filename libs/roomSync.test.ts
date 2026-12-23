import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createRoomSync, DRIFT_SECONDS } from "./roomSync";

type Sync = ReturnType<typeof createRoomSync>;
const LATENCY = 80;

/** Two or more simulated listeners sharing one channel, on fake time. */
const createRoom = () => {
  const members: { sync: Sync; sent: unknown[] }[] = [];

  const join = async (playingBefore?: number) => {
    // A fresh module instance is a separate browser with its own store.
    vi.resetModules();
    localStorage.clear();
    const store = (await import("@/hooks/usePlayer")).default;

    if (playingBefore) {
      store.setState({ activeId: playingBefore, order: [playingBefore] });
    }

    // Stands in for the audio element: applies seeks, then runs with the clock.
    let base = 0;
    let since = Date.now();
    let lag = 0;
    const position = () =>
      base + (store.getState().isPlaying ? (Date.now() - since) / 1000 : 0) - lag;
    store.subscribe((state, previous) => {
      const seeked =
        state.pendingSeek && state.pendingSeek.nonce !== previous.pendingSeek?.nonce;
      if (seeked || state.activeId !== previous.activeId) {
        base = seeked ? state.pendingSeek!.position : 0;
        lag = 0;
      } else if (state.isPlaying !== previous.isPlaying) {
        base += previous.isPlaying ? (Date.now() - since) / 1000 : 0;
      } else return;
      since = Date.now();
    });

    const member = { sent: [] as unknown[] } as (typeof members)[number];
    const toOthers = (deliver: (sync: Sync) => void) =>
      members
        .filter((other) => other !== member)
        .forEach((other) => setTimeout(() => deliver(other.sync), LATENCY));

    member.sync = createRoomSync({
      store,
      getPosition: position,
      send: (state) => {
        member.sent.push(state);
        const wire = JSON.parse(JSON.stringify(state));
        toOthers((sync) => sync.receive(wire));
      },
      requestState: () => toOthers((sync) => sync.answer()),
    });
    members.push(member);
    const stop = member.sync.start();

    return {
      store,
      position,
      sent: member.sent,
      sync: member.sync,
      stop,
      get: () => store.getState(),
      /** Falls behind by `seconds`, as after buffering. */
      stall: (seconds: number) => (lag = seconds),
    };
  };

  return { join };
};

describe("room sync", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const pair = async () => {
    const room = createRoom();
    const a = await room.join();
    const b = await room.join();
    await vi.advanceTimersByTimeAsync(2_000);
    return { room, a, b };
  };
  const settle = () => vi.advanceTimersByTimeAsync(500);

  it("follows play, pause, seek, skip and repeat", async () => {
    const { a, b } = await pair();

    a.get().playFrom(2, [1, 2, 3]);
    await settle();
    expect(b.get()).toMatchObject({ activeId: 2, isPlaying: true, order: [1, 2, 3] });

    a.get().requestSeek(90);
    await settle();
    expect(Math.abs(b.position() - a.position())).toBeLessThan(0.5);

    b.get().setIsPlaying(false);
    await settle();
    expect(a.get().isPlaying).toBe(false);

    b.get().playNext(true);
    await settle();
    expect(a.get()).toMatchObject({ activeId: 3, isPlaying: true });

    a.get().cycleRepeat();
    await settle();
    expect(b.get().repeat).toBe("all");
  });

  it("does not echo a change back and forth", async () => {
    const { a, b } = await pair();
    a.get().playFrom(1, [1, 2]);
    await settle();
    expect(a.sent).toHaveLength(1);
    expect(b.sent).toHaveLength(0);
  });

  it("puts a late joiner at the current song and position", async () => {
    const { room, a } = await pair();
    a.get().playFrom(1, [1, 2]);
    await vi.advanceTimersByTimeAsync(42_000);

    const late = await room.join();
    await settle();
    expect(late.get()).toMatchObject({ activeId: 1, isPlaying: true, order: [1, 2] });
    expect(Math.abs(late.position() - a.position())).toBeLessThan(0.5);
  });

  it("never offers a newcomer's old, unrelated song to the room", async () => {
    const { room, a } = await pair();
    a.get().playFrom(1, [1, 2]);
    await settle();

    const late = await room.join(99);
    late.sync.answer();
    await settle();
    expect(a.get().activeId).toBe(1);
    expect(late.get().activeId).toBe(1);
  });

  it("shares what the first person was already playing", async () => {
    const room = createRoom();
    await room.join(5);
    await vi.advanceTimersByTimeAsync(2_000);
    const second = await room.join();
    await settle();
    expect(second.get().activeId).toBe(5);
  });

  it("moves everyone to the same next song when one ends", async () => {
    const { a, b } = await pair();
    a.get().playFrom(1, [1, 2, 3]);
    await settle();

    // The follower's copy ends a moment later than the leader's.
    a.get().playNext();
    await vi.advanceTimersByTimeAsync(40);
    b.get().playNext();
    await settle();
    expect(a.get()).toMatchObject({ activeId: 2, isPlaying: true });
    expect(b.get()).toMatchObject({ activeId: 2, isPlaying: true });
  });

  it("pulls a player that fell behind back into step", async () => {
    const { a, b } = await pair();
    a.get().playFrom(1, [1]);
    await settle();
    b.stall(8);
    expect(a.position() - b.position()).toBeGreaterThan(DRIFT_SECONDS);

    await vi.advanceTimersByTimeAsync(30_000);
    expect(Math.abs(a.position() - b.position())).toBeLessThan(DRIFT_SECONDS);
  });

  it("does not pause the room when one browser blocks sound", async () => {
    const { room, a, b } = await pair();
    a.get().playFrom(1, [1, 2]);
    await settle();

    b.get().setBlocked();
    await settle();
    expect(a.get().isPlaying).toBe(true);
    expect(b.get().isBlocked).toBe(true);

    // A newcomer must hear the room, not the blocked player.
    await vi.advanceTimersByTimeAsync(5_000);
    const late = await room.join();
    await settle();
    expect(late.get().isPlaying).toBe(true);
    expect(a.get().isPlaying).toBe(true);

    // The tap that unblocks it catches up instead of rewinding everyone.
    b.get().setIsPlaying(true);
    await settle();
    expect(b.get().isPlaying).toBe(true);
    expect(Math.abs(a.position() - b.position())).toBeLessThan(DRIFT_SECONDS);
    expect(a.position()).toBeGreaterThan(5);
  });

  it("ignores malformed messages", async () => {
    const { a } = await pair();
    a.get().playFrom(1, [1]);
    const before = a.get();
    for (const bad of [
      null,
      {},
      { songId: "1", isPlaying: true, position: 0, order: [], repeat: "off" },
      { songId: 5, isPlaying: true, position: -1, order: [5], repeat: "off" },
      {
        songId: 5,
        isPlaying: true,
        position: 0,
        order: Array(5000).fill(1),
        repeat: "off",
      },
    ]) {
      a.sync.receive(bad);
    }
    expect(a.get()).toBe(before);
  });

  it("stops after leaving", async () => {
    const { a, b } = await pair();
    b.stop();
    b.get().playFrom(7, [7]);
    await settle();
    expect(a.get().activeId).toBeUndefined();
  });
});
