import { expect, it } from "vitest";

import { createRoomCode, parseRoomCode } from "./roomCode";

it("makes codes that can be joined", () => {
  const codes = Array.from({ length: 50 }, createRoomCode);
  expect(codes.every((code) => parseRoomCode(code) === code)).toBe(true);
  expect(new Set(codes).size).toBe(50);
});

it("reads a code however it was typed, and refuses anything else", () => {
  expect(parseRoomCode(" k7qx2m ")).toBe("K7QX2M");
  for (const bad of ["", "K7QX2", "K7QX2MM", "K7-X2M", "../../a"]) {
    expect(parseRoomCode(bad)).toBeNull();
  }
});
