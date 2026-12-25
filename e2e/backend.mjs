/**
 * A pretend Supabase and music host for the browser tests. Everything is in
 * memory, so the tests need no account and can never touch real data.
 *
 * It also passes all other requests on to the app, because the app's Content
 * Security Policy only allows https hosts besides its own address.
 */
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import http from "node:http";

const PORT = Number(process.env.E2E_PORT);
const APP_PORT = PORT + 1;
const ORIGIN = `http://localhost:${PORT}`;

const app = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-p", String(APP_PORT)],
  { stdio: "inherit" }
);
process.on("exit", () => app.kill());
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => process.exit());

// ---- data ----------------------------------------------------------------
const catalog = JSON.parse(readFileSync("media/catalog.json", "utf8"));
const now = "2026-12-24T00:00:00Z";
const authors = [...new Set(catalog.map((song) => song.author))];
const artists = authors.map((name, i) => ({
  id: i + 1,
  name,
  slug: name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, ""),
  image_path: null,
  created_at: now,
}));
const tables = {
  songs: catalog.map((song, i) => ({
    id: i + 1,
    created_at: now,
    user_id: null,
    hidden: false,
    ...song,
    artist_id: authors.indexOf(song.author) + 1,
  })),
  artists,
  playlists: [],
  playlist_songs: [],
  liked_songs: [],
  products: [
    {
      id: "prod_pretend",
      active: true,
      name: "Earshot Premium",
      "prices.active": true, // what the filter on the joined table asks for
      prices: [
        {
          id: "price_pretend",
          active: true,
          currency: "usd",
          unit_amount: 500,
          interval: "month",
        },
      ],
    },
  ],
};
const join = {
  songs: (row) => tables.songs.find((song) => song.id === row.song_id),
  artists: (row) => artists.find((artist) => artist.id === row.artist_id),
};

// ---- PostgREST, as far as the app uses it ---------------------------------
const userOf = (req) => {
  const [, payload] = (req.headers.authorization ?? "").split(".");
  if (!payload) return null;
  return JSON.parse(Buffer.from(payload, "base64url")).sub ?? null;
};

const matches = (row, column, filter) => {
  const [, op, value] = /^(eq|in|ilike|like|not\.is|is)\.(.*)$/.exec(filter) ?? [];
  if (op === "eq") return String(row[column]) === value;
  if (op === "in") return value.slice(1, -1).split(",").includes(String(row[column]));
  if (op === "not.is") return row[column] != null;
  if (op === "ilike" || op === "like") {
    const text = value.replace(/[%"]/g, "").toLowerCase();
    return String(row[column]).toLowerCase().includes(text);
  }
  throw new Error(`The pretend backend does not know the filter ${filter}`);
};

const select = (table, query, user) => {
  let rows = tables[table] ?? [];
  if (table === "playlists") {
    rows = rows.filter((row) => row.is_public || row.user_id === user);
  }
  if (table === "liked_songs") rows = rows.filter((row) => row.user_id === user);

  for (const [key, value] of query) {
    if (["select", "order", "limit", "offset", "columns"].includes(key)) continue;
    if (key.endsWith(".order")) continue;
    rows =
      key === "or"
        ? rows.filter((row) =>
            value
              .slice(1, -1)
              .split(",")
              .some((part) => {
                const dot = part.indexOf(".");
                return matches(row, part.slice(0, dot), part.slice(dot + 1));
              })
          )
        : rows.filter((row) => matches(row, key, value));
  }
  const offset = Number(query.get("offset") ?? 0);
  rows = rows.slice(offset, offset + Number(query.get("limit") ?? 1000));

  const joined = Object.keys(join).filter((name) =>
    query.get("select")?.includes(`${name}(`)
  );
  return rows.map((row) => ({
    ...row,
    ...Object.fromEntries(
      [
        ...joined,
        ...(query.get("select")?.includes("artists!") ? ["artists"] : []),
      ].map((name) => [name, join[name](row)])
    ),
  }));
};

let nextId = 1000;
const write = (method, table, query, body, user) => {
  const rows = (tables[table] ??= []);
  if (method === "POST") {
    const added = [body]
      .flat()
      .map((row) => ({ id: nextId++, created_at: now, ...row }));
    rows.push(...added);
    return added;
  }
  const hit = select(table, query, user).map((row) =>
    rows.find((r) => r.id === row.id)
  );
  if (method === "PATCH") hit.forEach((row) => Object.assign(row, body));
  if (method === "DELETE") hit.forEach((row) => rows.splice(rows.indexOf(row), 1));
  return hit;
};

// ---- a song: ten quiet seconds --------------------------------------------
const RATE = 8000;
const wav = Buffer.alloc(44 + RATE * 10, 128);
wav.write("RIFF");
wav.writeUInt32LE(wav.length - 8, 4);
wav.write("WAVEfmt ", 8);
wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(RATE, 24);
wav.writeUInt32LE(RATE, 28);
wav.writeUInt16LE(1, 32);
wav.writeUInt16LE(8, 34);
wav.write("data", 36);
wav.writeUInt32LE(RATE * 10, 40);

const COVER = `<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>`;

// ---- server ---------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, ORIGIN);
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = Buffer.concat(chunks);
  const json = (value, status = 200) => {
    res.writeHead(status, { "content-type": "application/json" });
    res.end(JSON.stringify(value));
  };

  if (url.pathname.startsWith("/rest/v1/")) {
    const table = url.pathname.slice("/rest/v1/".length);
    const user = userOf(req);
    if (table === "rpc/upload_limit") return json(5);
    if (table.startsWith("rpc/")) return json(0);
    const rows = ["GET", "HEAD"].includes(req.method)
      ? select(table, url.searchParams, user)
      : write(
          req.method,
          table,
          url.searchParams,
          body.length ? JSON.parse(body) : null,
          user
        );
    if (!req.headers.accept?.includes("pgrst.object")) return json(rows);
    if (rows.length) return json(rows[0]);
    return json({ code: "PGRST116", details: "The result contains 0 rows" }, 406);
  }

  if (url.pathname === "/auth/v1/user") {
    const id = userOf(req);
    return json({
      id,
      email: `${id}@example.com`,
      app_metadata: {},
      user_metadata: {},
    });
  }
  if (url.pathname.startsWith("/auth/v1/")) return json({ msg: "Not available" }, 400);

  if (url.pathname.startsWith("/media/") && url.pathname.endsWith(".mp3")) {
    const [, from, to] = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? "") ?? [];
    const start = Number(from ?? 0);
    const end = to ? Math.min(Number(to), wav.length - 1) : wav.length - 1;
    res.writeHead(from ? 206 : 200, {
      "content-type": "audio/wav",
      "accept-ranges": "bytes",
      "content-length": end - start + 1,
      ...(from && { "content-range": `bytes ${start}-${end}/${wav.length}` }),
    });
    return res.end(wav.subarray(start, end + 1));
  }
  if (url.pathname.startsWith("/media/") || url.pathname === "/_next/image") {
    res.writeHead(200, { "content-type": "image/svg+xml" });
    return res.end(COVER);
  }

  http
    .request(
      { port: APP_PORT, path: req.url, method: req.method, headers: req.headers },
      (reply) => {
        res.writeHead(reply.statusCode, reply.headers);
        reply.pipe(res);
      }
    )
    .on("error", () => res.writeHead(502).end())
    .end(body);
});
server.listen(PORT);
