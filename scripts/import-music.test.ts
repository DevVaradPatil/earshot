// @vitest-environment node
import { expect, it } from "vitest";

import { parseLicense, pickGenre } from "./import-music.mjs";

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
