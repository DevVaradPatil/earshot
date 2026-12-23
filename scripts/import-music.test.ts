// @vitest-environment node
import { expect, it } from "vitest";

import { cleanTitle, fileKey, parseLicense, pickGenre } from "./import-music.mjs";

it("accepts only licences that allow a converted copy in an app with a paid plan", () => {
  expect(parseLicense("http://creativecommons.org/licenses/by-sa/3.0/us/")).toEqual({
    license: "CC BY-SA 3.0 US",
    license_url: "https://creativecommons.org/licenses/by-sa/3.0/us/",
  });
  expect(parseLicense("https://creativecommons.org/licenses/by/4.0/")?.license).toBe(
    "CC BY 4.0"
  );
  for (const kind of ["by-nc", "by-nd", "by-nc-sa", "by-nc-nd"]) {
    expect(
      parseLicense(`https://creativecommons.org/licenses/${kind}/4.0/`)
    ).toBeNull();
  }
  expect(parseLicense(undefined)).toBeNull();
});

it("sorts by the most specific style", () => {
  expect(pickGenre(["Electronic", "Hip-Hop"])).toBe("Hip Hop");
  expect(pickGenre(["dark ambient"])).toBe("Ambient");
  expect(pickGenre(["netlabel"])).toBeNull();
});

it("never gives two songs the same file", () => {
  const long = "a very long release name that goes on well past sixty characters part";
  const keys = [`${long} one`, `${long} two`, "x \u6771", "x \u4eac"].map(fileKey);
  expect(new Set(keys).size).toBe(4);
  expect(keys.every((key) => /^[a-z0-9-]{1,60}$/.test(key))).toBe(true);
});

it.each([
  ["01 Jammed", "Jammed"],
  ["02 - Tiefsee", "Tiefsee"],
  ["3. Time the Illusion (6:13)", "Time the Illusion"],
  ["01 Band_-_Mist", "Mist"],
  ["1-Collage #1", "Collage #1"],
  ["3pm", "3pm"],
  ["7 Days", "7 Days"],
  ["1984", "1984"],
])("cleans the title %s", (title, expected) => {
  expect(cleanTitle(title, "Band | Someone")).toBe(expected);
});
