/**
 * The code is what lets people in, so it must not be guessable. No I, O, 0 or
 * 1: 32 symbols divide 256 evenly, and none look alike.
 */
const SYMBOLS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const createRoomCode = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(6)),
    (byte) => SYMBOLS[byte % 32]
  ).join("");

/** What someone typed or pasted, as a code. Null when it cannot be one. */
export const parseRoomCode = (text: string) => {
  const code = text.trim().toUpperCase();
  return /^[A-Z0-9]{6}$/.test(code) ? code : null;
};
