import { expect, it } from "vitest";

import { parseReaction } from "./reactions";

it("accepts known reactions and drops everything else", () => {
  expect(parseReaction({ emoji: "🔥", userId: "a", extra: 1 })).toEqual({
    emoji: "🔥",
    userId: "a",
  });
  for (const bad of [
    null,
    undefined,
    "🔥",
    {},
    { emoji: "🔥" },
    { emoji: "<img>", userId: "a" },
    { emoji: "toString", userId: "a" },
    { emoji: ["🔥"], userId: "a" },
  ]) {
    expect(parseReaction(bad)).toBeNull();
  }
});
