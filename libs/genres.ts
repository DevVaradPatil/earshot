/** The genres imported music is sorted into, in the order they are shown. */
export const GENRES = [
  "Ambient",
  "Classical",
  "Electronic",
  "Experimental",
  "Hip Hop",
  "House",
  "Jazz",
  "Metal",
  "Pop",
  "Rock",
  "Techno",
  "World",
] as const;

export type Genre = (typeof GENRES)[number];
