// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { PGlite } from "@electric-sql/pglite";
import { pg_trgm } from "@electric-sql/pglite/contrib/pg_trgm";
import { beforeAll, describe, expect, it } from "vitest";

/**
 * Runs every real migration against an in-process Postgres and checks who can
 * reach what. The fixture includes leftover permissive policies, because those
 * are what left private tables public after migration 1.
 */
const ALICE = "00000000-0000-0000-0000-00000000000a";
const BOB = "00000000-0000-0000-0000-00000000000b";
const MIGRATIONS = path.join(process.cwd(), "supabase/migrations");
const RESET = "20261223000009_reset_policies.sql";

let db: PGlite;
const leakedBeforeReset: Record<string, number> = {};

const as = async (user: string | null, sql: string, topic = "") => {
  await db.exec(
    `select set_config('request.jwt.claim.sub', '${user ?? ""}', false);
     select set_config('realtime.topic', '${topic}', false);
     set role ${user ? "authenticated" : "anon"};`
  );
  try {
    return (await db.query<Record<string, unknown>>(sql)).rows;
  } finally {
    await db.exec("reset role");
  }
};
const count = async (user: string | null, table: string, topic?: string) =>
  (await as(user, `select 1 from ${table}`, topic)).length;

const DENIED = /row-level security|permission denied/;

beforeAll(async () => {
  db = await PGlite.create({ extensions: { pg_trgm } });
  await db.exec(readFileSync(path.join(__dirname, "baseline.sql"), "utf8"));
  await db.exec(`
    insert into auth.users values ('${ALICE}', 'alice@example.com'), ('${BOB}', 'bob@example.com');
    insert into public.songs (title, author, song_path, user_id) values ('One', 'Artist', 'flat', '${ALICE}');
    insert into public.liked_songs (user_id, song_id) values ('${ALICE}', 1);
    insert into public.playlists (user_id, name, song_ids) values ('${ALICE}', 'Mix', '{1}');
    insert into public.customers values ('${ALICE}', 'cus_1');
    insert into public.subscriptions (id, user_id, status) values ('sub_1', '${ALICE}', 'active');
  `);

  for (const file of readdirSync(MIGRATIONS).sort()) {
    if (file === RESET) {
      leakedBeforeReset.liked_songs = await count(null, "liked_songs");
      leakedBeforeReset.playlists = await count(null, "playlists");
    }
    const sql = readFileSync(path.join(MIGRATIONS, file), "utf8");
    await db.exec(sql);
    // The reset claims to be safe to run twice.
    if (file === RESET) await db.exec(sql);
  }

  await db.exec(`
    insert into public.follows (user_id, artist_id) values ('${ALICE}', 1);
    insert into public.play_events (user_id, song_id) values ('${ALICE}', 1);
    insert into public.room_members (room_code, user_id) values ('ROOM01', '${ALICE}');
    insert into public.messages (room_code, user_id, content) values ('ROOM01', '${ALICE}', 'hi');
    insert into storage.objects (bucket_id, name) values ('songs', '${ALICE}/a.mp3');
    insert into realtime.messages (extension, topic) values ('broadcast', 'room:ROOM01');
  `);
}, 60_000);

describe("database access rules", () => {
  it("reproduces the original leak before the reset", () => {
    expect(leakedBeforeReset).toEqual({ liked_songs: 1, playlists: 1 });
  });

  it.each([
    "users",
    "liked_songs",
    "playlists",
    "playlist_songs",
    "play_events",
    "follows",
    "messages",
    "customers",
    "subscriptions",
    "room_members",
    "storage.objects",
  ])("hides %s from visitors and from other users", async (table) => {
    expect(await count(null, table)).toBe(0);
    // Bob legitimately sees his own profile row and nothing else.
    expect(await count(BOB, table)).toBe(table === "users" ? 1 : 0);
  });

  it.each(["songs", "artists"])("keeps %s public", async (table) => {
    expect(await count(null, table)).toBeGreaterThan(0);
  });

  it("lets owners read their own data", async () => {
    for (const table of ["liked_songs", "playlists", "playlist_songs", "follows"]) {
      expect(await count(ALICE, table)).toBe(1);
    }
  });

  it("rejects writing as somebody else", async () => {
    const like = `insert into liked_songs (user_id, song_id) values ('${ALICE}', 1)`;
    await expect(as(BOB, like)).rejects.toThrow(DENIED);
    await expect(as(null, like)).rejects.toThrow(DENIED);
    await expect(
      as(BOB, "insert into playlist_songs (playlist_id, song_id) values (1, 1)")
    ).rejects.toThrow(DENIED);
  });

  it("publishes a follower count without the followers", async () => {
    const rows = await as(null, "select artist_follower_count(1) as n");
    expect(Number(rows[0].n)).toBe(1);
  });

  const song = (user: string, folder: string, name = "x") =>
    `insert into songs (title, author, song_path, user_id) values ('T', 'A', '${folder}/${name}', '${user}')`;
  const file = (bucket: string, folder: string, name = "x", size = 1) =>
    `insert into storage.objects (bucket_id, name, metadata) values ('${bucket}', '${folder}/${name}', '{"size": ${size}}')`;

  it("allows uploads only into your own folder, and a song only with its file", async () => {
    await as(BOB, file("images", BOB));
    await expect(as(BOB, song(BOB, BOB))).rejects.toThrow(DENIED);
    await as(BOB, file("songs", BOB));
    await as(BOB, song(BOB, BOB));

    await expect(as(BOB, song(BOB, ALICE, "a.mp3"))).rejects.toThrow(DENIED);
    await expect(as(BOB, file("songs", ALICE))).rejects.toThrow(DENIED);
    await expect(as(BOB, file("images", ALICE))).rejects.toThrow(DENIED);
    await expect(as(null, file("songs", BOB, "anon"))).rejects.toThrow(DENIED);
  });

  it("limits free uploads, gives subscribers more, and frees the place again", async () => {
    // Bob has one song from the test above, Alice one from the setup.
    for (let n = 2; n <= 5; n++) await as(BOB, file("songs", BOB, `n${n}`));
    await expect(as(BOB, file("songs", BOB, "n6"))).rejects.toThrow(DENIED);
    await as(BOB, file("images", BOB, "still-fine"));

    await as(BOB, `delete from storage.objects where name = '${BOB}/n5'`);
    await as(BOB, file("songs", BOB, "n6"));

    for (let n = 2; n <= 25; n++) await as(ALICE, file("songs", ALICE, `n${n}`));
    await expect(as(ALICE, file("songs", ALICE, "n26"))).rejects.toThrow(DENIED);
  });

  it("stops all uploads before the free storage is full", async () => {
    await db.exec(file("songs", "library", "huge", 800 * 1024 * 1024));
    await expect(as(BOB, file("images", BOB, "late"))).rejects.toThrow(DENIED);
    await db.exec("delete from storage.objects where name = 'library/huge'");
    await as(BOB, file("images", BOB, "late"));
  });

  it("does not let an uploader claim a licence or hide a song", async () => {
    for (const column of ["license", "source_url", "hidden"]) {
      await expect(
        as(
          BOB,
          `insert into songs (title, author, song_path, user_id, ${column})
                 values ('T', 'A', '${BOB}/n2', '${BOB}', null)`
        )
      ).rejects.toThrow(DENIED);
    }
  });

  it("lets only the uploader edit or delete a song", async () => {
    const mine = `song_path = '${BOB}/x'`;
    const title = async () =>
      (await db.query<{ title: string }>(`select title from songs where ${mine}`)).rows;

    await as(ALICE, `update songs set title = 'Stolen' where ${mine}`);
    await as(ALICE, `delete from songs where ${mine}`);
    expect(await title()).toEqual([{ title: "T" }]);

    await as(BOB, `update songs set title = 'Mine', genre = 'Jazz' where ${mine}`);
    expect(await title()).toEqual([{ title: "Mine" }]);
    await as(BOB, `delete from songs where ${mine}`);
    expect(await title()).toEqual([]);
  });

  it("shares a playlist only once its owner makes it public", async () => {
    const seen = async (user: string | null) => [
      await count(user, "playlists"),
      await count(user, "playlist_songs"),
    ];
    expect(await seen(null)).toEqual([0, 0]);
    await as(BOB, "update playlists set is_public = true");
    expect(await seen(BOB)).toEqual([0, 0]);

    await as(ALICE, "update playlists set is_public = true");
    expect(await seen(null)).toEqual([1, 1]);
    expect(await seen(BOB)).toEqual([1, 1]);

    // Reading is all that sharing gives away.
    await as(BOB, "update playlists set name = 'Mine now'");
    await as(BOB, "delete from playlists");
    await as(BOB, "delete from playlist_songs");
    await expect(
      as(BOB, "insert into playlist_songs (playlist_id, song_id) values (1, 1)")
    ).rejects.toThrow(DENIED);
    expect(await as(ALICE, "select name from playlists")).toEqual([{ name: "Mix" }]);

    await as(ALICE, "update playlists set is_public = false");
    expect(await seen(null)).toEqual([0, 0]);
  });

  it("removes everything of a deleted account and nothing of anyone else", async () => {
    const id = "00000000-0000-0000-0000-00000000000d";
    await db.exec(`
      insert into auth.users values ('${id}', 'd@example.com');
      insert into customers values ('${id}', 'cus_d');
      insert into subscriptions (id, user_id, status) values ('sub_d', '${id}', 'canceled');
      insert into playlists (user_id, name) values ('${id}', 'D');
      insert into songs (title, author, song_path, user_id) values ('D', 'D', 'd', '${id}');
      insert into liked_songs (user_id, song_id) values ('${id}', 1);
    `);
    const others = async () =>
      (await db.query("select count(*) n from playlists where user_id = $1", [ALICE]))
        .rows;
    const before = await others();
    await db.exec(`delete from auth.users where id = '${id}'`);

    for (const table of ["songs", "playlists", "liked_songs", "subscriptions"]) {
      const { rows } = await db.query(`select 1 from ${table} where user_id = $1`, [
        id,
      ]);
      expect(rows, table).toEqual([]);
    }
    expect(
      (await db.query("select 1 from customers where id = $1", [id])).rows
    ).toEqual([]);
    expect(await others()).toEqual(before);
  });

  it("still creates a profile when somebody signs up", async () => {
    const id = "00000000-0000-0000-0000-00000000000c";
    await db.exec(`insert into auth.users values ('${id}', 'c@example.com')`);
    expect(await count(id, "users")).toBe(1);
  });

  it("does not let an owner repoint a song at another file", async () => {
    await as(ALICE, "update songs set title = 'Renamed' where id = 1");
    await expect(
      as(ALICE, "update songs set song_path = 'other' where id = 1")
    ).rejects.toThrow(DENIED);
  });

  it("opens a room only to people who joined it", async () => {
    const topic = "room:ROOM01";
    const say = `insert into messages (room_code, user_id, content) values ('ROOM01', '${BOB}', 'yo')`;
    const broadcast = "insert into realtime.messages (extension) values ('broadcast')";

    expect(await count(BOB, "realtime.messages", topic)).toBe(0);
    await expect(as(BOB, say)).rejects.toThrow(DENIED);
    await expect(as(BOB, broadcast, topic)).rejects.toThrow(DENIED);

    await as(
      BOB,
      `insert into room_members (room_code, user_id) values ('ROOM01', '${BOB}')`
    );
    expect(await count(BOB, "messages")).toBe(1);
    await as(BOB, say);
    await as(BOB, broadcast, topic);
    await expect(as(BOB, broadcast, "room:OTHER1")).rejects.toThrow(DENIED);
  });

  it("stops one person from flooding a table, whatever dates they send", async () => {
    const flood = (user: string, rows: number) =>
      as(
        user,
        `insert into messages (room_code, user_id, content, created_at)
         select 'ROOM02', '${user}', 'x', '2020-01-01' from generate_series(1, ${rows})`
      );
    for (const user of [ALICE, BOB]) {
      await as(user, `insert into room_members values ('ROOM02', '${user}')`);
    }
    await db.exec("delete from messages");

    await flood(ALICE, 30);
    await expect(flood(ALICE, 1)).rejects.toMatchObject({ code: "PT429" });
    await flood(BOB, 1);
    await as(ALICE, "delete from messages");
    expect(await count(ALICE, "messages")).toBe(31);

    for (const [table, values, limit] of [
      ["playlists (user_id, name)", `'${BOB}', 'p' || i`, 30],
      ["play_events (user_id, song_id)", `'${BOB}', 1`, 120],
      ["room_members (user_id, room_code)", `'${BOB}', 'R' || (10000 + i)`, 30],
    ] as const) {
      const add = `insert into ${table} select ${values} from generate_series(1, ${limit + 1}) i`;
      await expect(as(BOB, add), table).rejects.toMatchObject({ code: "PT429" });
    }
  });

  it("deletes room chat after a day, and only then", async () => {
    await db.exec(`
      delete from messages;
      insert into messages (room_code, user_id, content)
        values ('ROOM02', '${ALICE}', 'old'), ('ROOM02', '${ALICE}', 'new');
      update messages set created_at = now() - interval '25 hours' where content = 'old';
      select purge_old_messages();
    `);
    expect(await as(ALICE, "select content from messages")).toEqual([
      { content: "new" },
    ]);
    await expect(as(ALICE, "select purge_old_messages()")).rejects.toThrow(DENIED);
  });

  it("gives every new song an artist, and only one per name", async () => {
    const add = (title: string, author: string) =>
      db.query(
        `insert into songs (title, author, song_path, user_id) values ($1, $2, $1, '${ALICE}')`,
        [title, author]
      );
    await add("a1", "New Band");
    await add("a2", " new band ");
    await add("a3", "\u0905\u0930\u093f\u091c\u0940\u0924");
    await add("a4", "\u6771\u4eac");

    const { rows } = await db.query<{ artist_id: number }>(
      "select artist_id from songs where title like 'a_' order by title"
    );
    const ids = rows.map((r) => r.artist_id);
    expect(ids.every(Boolean)).toBe(true);
    expect(ids[0]).toBe(ids[1]);
    expect(new Set(ids).size).toBe(3);
  });

  it("does not let a visitor add a song to the shared catalogue", async () => {
    await expect(
      as(
        ALICE,
        "insert into songs (title, author, song_path) values ('x', 'y', 'library/x.mp3')"
      )
    ).rejects.toThrow(DENIED);
  });

  it("hides a song, and an artist with nothing else, from everyone", async () => {
    await db.exec(
      `insert into songs (title, author, song_path, hidden, user_id)
       values ('Old hit', 'Gone Band', 'old', true, '${ALICE}');
       insert into liked_songs (user_id, song_id)
       select '${ALICE}', id from songs where title = 'Old hit'`
    );
    for (const user of [null, ALICE, BOB]) {
      expect(await as(user, "select 1 from songs where title = 'Old hit'")).toEqual([]);
      expect(await as(user, "select 1 from artists where name = 'Gone Band'")).toEqual(
        []
      );
      expect(await count(user, "artists")).toBeGreaterThan(0);
    }
    await expect(as(ALICE, "update songs set hidden = false")).rejects.toThrow(DENIED);
    // Kept, so unhiding brings the likes back.
    const { rows } = await db.query(
      "select 1 from liked_songs join songs on songs.id = song_id where title = 'Old hit'"
    );
    expect(rows).toHaveLength(1);
  });
});
