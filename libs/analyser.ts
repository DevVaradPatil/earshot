import { getAudio } from "./audio";

/**
 * Reads how loud each pitch is while music plays.
 *
 * It listens to a copy of the sound. Routing the player itself through Web
 * Audio would be simpler, but iPhones stop such audio when the screen locks.
 * Safari cannot copy the sound, so there this returns null.
 */
type CapturingAudio = HTMLAudioElement & { captureStream?: () => MediaStream };

let context: AudioContext | undefined;
let analyser: AnalyserNode | undefined;
let source: MediaStreamAudioSourceNode | undefined;
let sourceTrack: MediaStreamTrack | undefined;
let stream: MediaStream | undefined;

export const canAnalyse = () =>
  "captureStream" in HTMLMediaElement.prototype && "AudioContext" in window;

/** The levels right now, from low to high pitch, or null when unavailable. */
export const readLevels = (into: Uint8Array<ArrayBuffer>): boolean => {
  if (!canAnalyse()) return false;
  try {
    stream ??= (getAudio() as CapturingAudio).captureStream!();
    // Every song adds its own track, and Chrome leaves the old ones open.
    const track = stream.getAudioTracks().at(-1);
    if (!track) return false;

    if (!context || !analyser) {
      context = new AudioContext();
      analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.82;
    }
    if (track !== sourceTrack) {
      source?.disconnect();
      if (sourceTrack) stream.removeTrack(sourceTrack);
      source = context.createMediaStreamSource(new MediaStream([track]));
      source.connect(analyser);
      sourceTrack = track;
    }
    if (context.state === "suspended") void context.resume();
    analyser.getByteFrequencyData(into);
    return true;
  } catch {
    // A host that does not allow its sound to be read. Playing still works.
    return false;
  }
};

/** Lets the device rest when nothing is drawing. */
export const stopReading = () => void context?.suspend().catch(() => {});
