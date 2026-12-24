/**
 * The app's one audio element.
 *
 * It lives outside React so it survives navigation and track changes. Reusing
 * a single element also matters on iOS, where only an element that has already
 * been started by a tap may play again from the lock screen.
 */
let element: HTMLAudioElement | undefined;

export const getAudio = (): HTMLAudioElement => {
  if (!element) {
    element = new Audio();
    // The visualiser may only read sound that was asked for this way. Both
    // hosts must answer with Access-Control-Allow-Origin, or nothing plays.
    element.crossOrigin = "anonymous";
    // A restored queue should not download a whole track before anyone
    // presses play.
    element.preload = "metadata";
  }
  return element;
};

/** Seconds into `songId`, or undefined while that track is still loading. */
export const getPlaybackPosition = (songId: number | undefined) =>
  element && songId !== undefined && element.dataset.songId === String(songId)
    ? element.currentTime
    : undefined;
