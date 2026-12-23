/**
 * Builds the shared music library from openly licensed sources.
 *
 *   node scripts/import-music.mjs            choose, download and convert
 *   node --env-file=.env scripts/import-music.mjs --publish   add to Supabase
 *
 * Deploy media/ between the two, so no song is listed before it can play.
 * Both steps are safe to repeat: finished songs are skipped.
 *
 * Only CC BY, CC BY-SA and CC0. "NonCommercial" is out because the app sells a
 * plan, "NoDerivatives" because every file is converted. Needs ffmpeg.
 */
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import { GENRES } from "../libs/genres.ts";

const run = promisify(execFile);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const LIBRARY = path.join(ROOT, "media/public/library");
const CATALOG = path.join(ROOT, "media/catalog.json");

const RELEASES_PER_GENRE = 5;
const TRACKS_PER_RELEASE = 2;
const INCOMPETECH_PER_GENRE = 3;
const WORKERS = 6;
const SECONDS = { min: 75, max: 480 };

const HEADERS = { "User-Agent": "music-library-import/1.0" };

// First match wins, so specific styles come before broad ones.
const STYLES = [
  ["Hip Hop", /\b(hip.?hop|rap|trip.?hop|boom bap)\b/],
  ["Jazz", /\b(jazz|swing|bebop)\b/],
  ["Metal", /\b(metal|doom|sludge)\b/],
  ["Classical", /\b(classical|piano|orchestral|chamber|neoclassical)\b/],
  ["House", /\b(house|deep house|disco)\b/],
  ["Techno", /\b(techno|minimal techno|dub techno)\b/],
  ["World", /\b(world|folk|latin|cumbia|african|reggae|dub)\b/],
  ["Rock", /\b(rock|post.?rock|punk|indie|shoegaze|garage)\b/],
  ["Pop", /\b(pop|synth.?pop|electropop|dream pop)\b/],
  ["Ambient", /\b(ambient|downtempo|chillout)\b/],
  ["Electronic", /\b(electronica?|idm|electro|breakbeat)\b/],
  ["Experimental", /\b(experimental|abstract)\b/],
];
// Uncertain rights (covers, samples, mixes), or not something to press play on.
const SKIP =
  /\b(noise\w*|noisecore|remix\w*|mixtape|dj|mix|mash.?ups?|plunder\w*|sampl\w*|bootleg|covers?|tribute|soundtrack|live|podcast|radio|spoken|speech|vaporwave|meme|ai|suno|udio|nsfw|porn\w*|sex\w*|fuck\w*|shit\w*|cunt|dick\w*|cock|pussy|public domain|unknown|bitch\w*|nazi\w*|rape|kill\w*|suicide|trash\w*|zappa|sebkha.*|demo|test|compilation|various)\b/i;

const list = (value) => [value ?? []].flat();
/**
 * A readable file name that is unique to this text. Whatever a slug drops, such
 * as the end of a long title or Japanese letters, is covered by a hash, or two
 * songs could share one file.
 */
export const fileKey = (text) => {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  if (slug.length <= 60 && /^[\x20-\x7e]*$/.test(text)) return slug;
  const hash = createHash("sha256").update(text).digest("hex").slice(0, 8);
  return `${slug.slice(0, 50).replace(/-$/, "")}-${hash}`;
};

/** Titles often carry the track number, the artist or the length. */
export const cleanTitle = (title, author) => {
  const text = title
    .replace(/_/g, " ")
    .replace(/^\s*(?:0\d|\d{1,2}(?=\s*[.)-]))[\s.)-]*(?=\S)/, "")
    .replace(/\s*\(\d{1,2}:\d{2}\)\s*$/, "")
    .trim();
  const prefix = `${author.split("|")[0].trim()} - `.toLowerCase();
  return (
    (text.toLowerCase().startsWith(prefix) ? text.slice(prefix.length) : text).trim() ||
    title
  );
};

const getJson = async (url) => {
  const res = await fetch(url, {
    headers: HEADERS,
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
};

export const parseLicense = (url) => {
  const cc =
    /creativecommons\.org\/licenses\/(by|by-sa)\/(\d\.\d)(?:\/([a-z]{2}))?(?:\/|$)/.exec(
      url ?? ""
    );
  if (cc) {
    const [, kind, version, region] = cc;
    return {
      license: ["CC", kind.toUpperCase(), version, region?.toUpperCase()]
        .filter(Boolean)
        .join(" "),
      license_url: `https://creativecommons.org/licenses/${kind}/${version}/${region ? `${region}/` : ""}`,
    };
  }
  return /creativecommons\.org\/publicdomain\/zero\/1\.0/.test(url ?? "")
    ? {
        license: "CC0 1.0",
        license_url: "https://creativecommons.org/publicdomain/zero/1.0/",
      }
    : null;
};

export const pickGenre = (tags) => {
  const text = tags.join(" ; ").toLowerCase();
  return STYLES.find(([, pattern]) => pattern.test(text))?.[0] ?? null;
};

const isPlayable = (seconds) => seconds >= SECONDS.min && seconds <= SECONDS.max;

/** Popular netlabel releases on the Internet Archive, one per artist. */
const findArchiveReleases = async () => {
  // The search cannot filter by licence, so this reads the whole collection in
  // slices by date and checks each licence here.
  const slices = [
    ["1996-01-01", "2008-12-31"],
    ["2009-01-01", "2011-12-31"],
    ["2012-01-01", "2014-12-31"],
    ["2015-01-01", "2019-12-31"],
    ["2020-01-01", "2099-12-31"],
  ];
  const pages = await Promise.all(
    slices.map(async ([from, to]) => {
      const items = [];
      let cursor;
      do {
        const page = await getJson(
          `https://archive.org/services/search/v1/scrape?${new URLSearchParams({
            q: `collection:netlabels AND mediatype:audio AND publicdate:[${from} TO ${to}]`,
            fields: "identifier,title,creator,licenseurl,downloads,subject",
            count: "10000",
            ...(cursor && { cursor }),
          })}`
        );
        items.push(...(page.items ?? []));
        cursor = page.cursor;
      } while (cursor);
      return items;
    })
  );
  const seen = new Set();
  return pages
    .flat()
    .sort((a, b) => (b.downloads ?? 0) - (a.downloads ?? 0))
    .flatMap((item) => {
      const creator = list(item.creator)[0]?.trim();
      const tags = list(item.subject);
      const genre = pickGenre(tags);
      if (!creator || !genre || !parseLicense(item.licenseurl)) return [];
      if (SKIP.test([item.title, creator, ...tags].join(" ; "))) return [];
      // "B.L.Underwood" and "BLUnderwood" are one artist.
      const name = creator.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
      if (seen.has(name)) return [];
      seen.add(name);
      return [{ id: item.identifier, creator, genre }];
    });
};

const readArchiveRelease = async ({ id, creator, genre }) => {
  const { metadata, files = [] } = await getJson(`https://archive.org/metadata/${id}`);
  const license = parseLicense(metadata?.licenseurl);
  const cover = files
    .filter(
      (file) =>
        /^(JPEG|PNG)$/.test(file.format) &&
        !/thumb|spectrogram|back|inlay|cd\b|disc/i.test(file.name)
    )
    // Real covers are big, but the largest scans are often booklets.
    .sort(
      (a, b) =>
        Number(/front|cover|folder/i.test(b.name)) -
          Number(/front|cover|folder/i.test(a.name)) || b.size - a.size
    )[0];
  if (!license || !cover || Number(cover.size) < 15_000) return [];

  const url = (name) =>
    `https://archive.org/download/${id}/${name.split("/").map(encodeURIComponent).join("/")}`;
  return files
    .filter(
      (file) =>
        file.format === "VBR MP3" &&
        file.title &&
        isPlayable(Number(file.length)) &&
        Number(file.size) < 25_000_000 &&
        !SKIP.test(file.title) &&
        // Another performer means a compilation, with rights to check one by one.
        [file.artist, file.creator].every(
          (name) => !name || list(name)[0].toLowerCase() === creator.toLowerCase()
        )
    )
    .slice(0, TRACKS_PER_RELEASE)
    .map((file) => ({
      key: fileKey(`${id}-${file.title}`),
      title: cleanTitle(file.title, creator),
      author: creator,
      album: (file.album || list(metadata.title)[0]).trim(),
      genre,
      ...license,
      source_url: `https://archive.org/details/${id}`,
      audioUrl: url(file.name),
      coverUrl: url(cover.name),
    }));
};

/** Kevin MacLeod's catalogue: one composer, but clear licences and good tags. */
const findIncompetechTracks = async () => {
  const base = "https://incompetech.com/music/royalty-free";
  const [pieces, names] = await Promise.all([
    getJson(`${base}/pieces.json`),
    getJson(`${base}/genre.json`),
  ]);
  const genres = {
    Classical: "Classical",
    Electronica: "Electronic",
    Jazz: "Jazz",
    Rock: "Rock",
    World: "World",
    African: "World",
    Funk: "Pop",
    Contemporary: "Ambient",
  };
  const taken = {};
  return pieces
    .sort((a, b) => b.uploaded.localeCompare(a.uploaded))
    .flatMap((piece) => {
      const genre =
        genres[names.find((name) => String(name.id) === String(piece.genre))?.genre];
      const [h, m, s] = piece.length.split(":").map(Number);
      if (!genre || !piece.isrc || !isPlayable(h * 3600 + m * 60 + s)) return [];
      if (SKIP.test(piece.title)) return [];
      taken[genre] = (taken[genre] ?? 0) + 1;
      if (taken[genre] > INCOMPETECH_PER_GENRE) return [];
      return [
        {
          key: fileKey(`kevin-macleod-${piece.title}`),
          title: piece.title,
          author: "Kevin MacLeod",
          album: null,
          genre,
          ...parseLicense("https://creativecommons.org/licenses/by/4.0/"),
          source_url: `${base}/index.html?isrc=${piece.isrc}`,
          audioUrl: `${base}/mp3-royaltyfree/${encodeURIComponent(piece.filename)}`,
          coverUrl: null,
        },
      ];
    });
};

const download = async (url, file) => {
  const res = await fetch(url, {
    headers: HEADERS,
    signal: AbortSignal.timeout(180_000),
  });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  await writeFile(file, Buffer.from(await res.arrayBuffer()));
};

const ffmpeg = (...args) =>
  run("ffmpeg", ["-v", "error", "-y", "-threads", "1", ...args], { timeout: 180_000 });

const addTrack = async ({ key, audioUrl, coverUrl, ...song }) => {
  const mp3 = path.join(LIBRARY, `${key}.mp3`);
  const jpg = path.join(LIBRARY, `${key}.jpg`);
  const tmp = await mkdtemp(path.join(os.tmpdir(), "import-music-"));
  try {
    if (!existsSync(jpg)) {
      const out = path.join(tmp, "out.jpg");
      if (coverUrl) {
        await download(coverUrl, path.join(tmp, "cover"));
        await ffmpeg(
          ...["-i", path.join(tmp, "cover"), "-frames:v", "1", "-q:v", "4"],
          ...["-vf", "scale=600:600:force_original_aspect_ratio=increase,crop=600:600"],
          out
        );
      } else {
        // No artwork at the source, so draw a gradient that is always the same
        // for the same song.
        const seed = [...key].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) >>> 0, 7);
        await ffmpeg(
          ...["-f", "lavfi", "-i", `gradients=s=600x600:n=3:seed=${seed % 1e9}`],
          ...["-frames:v", "1", "-q:v", "4", out]
        );
      }
      await rename(out, jpg).catch(async () => writeFile(jpg, await readFile(out)));
    }
    if (!existsSync(mp3)) {
      const out = path.join(tmp, "out.mp3");
      await download(audioUrl, path.join(tmp, "audio"));
      await ffmpeg(
        ...["-i", path.join(tmp, "audio"), "-map", "0:a:0", "-map_metadata", "-1"],
        ...["-ar", "44100", "-ac", "2", "-b:a", "128k", out]
      );
      await rename(out, mp3).catch(async () => writeFile(mp3, await readFile(out)));
    }
    const { stdout } = await run("ffprobe", [
      ...["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp3],
    ]);
    return {
      ...song,
      duration_seconds: Math.round(Number(stdout)),
      song_path: `library/${key}.mp3`,
      image_path: `library/${key}.jpg`,
    };
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
};

/** Runs `task` over `items`, a few at a time. A failure skips only its item. */
const inParallel = async (items, task) => {
  const results = [];
  const queue = [...items.entries()];
  await Promise.all(
    Array.from({ length: WORKERS }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const [index, item] = next;
        try {
          results[index] = await task(item);
        } catch (error) {
          console.warn(
            `Skipped ${item.key ?? item.id}: ${error.message.split("\n")[0]}`
          );
        }
      }
    })
  );
  return results.filter(Boolean);
};

const build = async () => {
  await mkdir(LIBRARY, { recursive: true });
  const existing = existsSync(CATALOG)
    ? JSON.parse(await readFile(CATALOG, "utf8"))
    : [];

  const [releases, incompetech] = await Promise.all([
    findArchiveReleases(),
    findIncompetechTracks(),
  ]);
  // Twice what is needed, because some have no usable cover or tracks.
  const shortlist = GENRES.flatMap((genre) =>
    releases.filter((r) => r.genre === genre).slice(0, RELEASES_PER_GENRE * 2)
  );
  const readable = (await inParallel(shortlist, readArchiveRelease)).filter(
    (tracks) => tracks.length > 0
  );
  const candidates = [
    ...GENRES.flatMap((genre) =>
      readable
        .filter(([track]) => track.genre === genre)
        .slice(0, RELEASES_PER_GENRE)
        .flat()
    ),
    ...incompetech,
  ];
  // A release can list the same title twice, in two versions.
  const chosen = [...new Map(candidates.map((track) => [track.key, track])).values()];
  if (releases.length === 0) throw new Error("The Internet Archive returned nothing");
  console.log(`${releases.length} usable releases, ${chosen.length} tracks chosen`);

  const added = await inParallel(chosen, addTrack);
  const songs = new Map([...existing, ...added].map((song) => [song.song_path, song]));
  // Songs from earlier runs stay, as long as their file is still here to deploy.
  const catalog = [...songs.values()]
    .filter((song) => existsSync(path.join(ROOT, "media/public", song.song_path)))
    .sort((a, b) => a.song_path.localeCompare(b.song_path));
  await writeFile(CATALOG, `${JSON.stringify(catalog, null, 2)}\n`);

  const count = (key) => new Set(catalog.map((song) => song[key])).size;
  console.log(
    `${catalog.length} songs by ${count("author")} artists in ${count("genre")} genres`
  );
};

const publish = async () => {
  const { createClient } = await import("@supabase/supabase-js");
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { persistSession: false } }
  );
  const catalog = JSON.parse(await readFile(CATALOG, "utf8"));
  const { error } = await supabase
    .from("songs")
    .upsert(catalog, { onConflict: "song_path" });
  if (error) throw new Error(error.message);
  console.log(`${catalog.length} songs published`);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await (process.argv.includes("--publish") ? publish() : build());
}
