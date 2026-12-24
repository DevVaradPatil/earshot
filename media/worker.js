/**
 * Cloudflare's static files ignore Range requests, and browsers need those to
 * skip within a song. This adds them.
 */
const worker = {
  async fetch(request, env) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405 });
    }

    const asset = await env.ASSETS.fetch(new Request(request.url));
    if (asset.status !== 200) return asset;

    const headers = new Headers({
      "Content-Type": "audio/mpeg",
      "Accept-Ranges": "bytes",
      // Lets the visualiser read the sound. The songs are public anyway.
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=31536000, immutable",
    });

    let body = asset.body;
    let size = Number(asset.headers.get("Content-Length"));
    if (!size) {
      body = await asset.arrayBuffer();
      size = body.byteLength;
    }

    const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("Range") ?? "");
    let start = 0;
    let end = size - 1;
    if (range && (range[1] || range[2])) {
      if (range[1]) {
        start = Number(range[1]);
        if (range[2]) end = Math.min(Number(range[2]), end);
      } else {
        // "bytes=-500" means the last 500 bytes.
        start = Math.max(size - Number(range[2]), 0);
      }
      if (start > end) {
        headers.set("Content-Range", `bytes */${size}`);
        return new Response(null, { status: 416, headers });
      }
      headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
    }

    const status = headers.has("Content-Range") ? 206 : 200;
    headers.set("Content-Length", String(end - start + 1));
    if (request.method === "HEAD") return new Response(null, { status, headers });

    // The usual first request asks for everything, so it streams untouched.
    if (start > 0 || end < size - 1) {
      const bytes = body instanceof ArrayBuffer ? body : await asset.arrayBuffer();
      body = bytes.slice(start, end + 1);
    }
    return new Response(body, { status, headers });
  },
};

export default worker;
