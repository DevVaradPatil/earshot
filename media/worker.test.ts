// @vitest-environment node
import { describe, expect, it } from "vitest";

import worker from "./worker";

const FILE = "0123456789";
const ask = (range: string | undefined, { method = "GET", length = true } = {}) =>
  worker.fetch(
    new Request("https://media.test/library/a.mp3", {
      method,
      headers: range ? { Range: range } : {},
    }),
    {
      ASSETS: {
        fetch: async () =>
          new Response(FILE, { headers: length ? { "Content-Length": "10" } : {} }),
      },
    }
  );

describe("media worker", () => {
  it.each([
    [undefined, 200, FILE, null],
    ["bytes=0-", 206, FILE, "bytes 0-9/10"],
    ["bytes=4-", 206, "456789", "bytes 4-9/10"],
    ["bytes=2-4", 206, "234", "bytes 2-4/10"],
    ["bytes=8-99", 206, "89", "bytes 8-9/10"],
    ["bytes=-3", 206, "789", "bytes 7-9/10"],
    ["bytes=10-", 416, "", "bytes */10"],
    ["nonsense", 200, FILE, null],
  ])("answers %s", async (range, status, body, contentRange) => {
    for (const length of [true, false]) {
      const res = await ask(range, { length });
      expect(res.status).toBe(status);
      expect(await res.text()).toBe(body);
      expect(res.headers.get("Content-Range")).toBe(contentRange);
    }
  });

  it("refuses writes", async () => {
    expect((await ask(undefined, { method: "POST" })).status).toBe(405);
  });

  it("lets the visualiser read the sound, whole or in part", async () => {
    for (const range of [undefined, "bytes=2-4", "bytes=99-"]) {
      const response = await ask(range);
      expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    }
  });
});
