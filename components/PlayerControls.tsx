"use client";

import { useState } from "react";
import * as RadixSlider from "@radix-ui/react-slider";
import { AiFillStepBackward, AiFillStepForward } from "react-icons/ai";
import {
  BsPauseFill,
  BsPlayFill,
  BsRepeat,
  BsRepeat1,
  BsShuffle,
} from "react-icons/bs";
import { HiSpeakerWave, HiSpeakerXMark } from "react-icons/hi2";

import { usePlaybackClock } from "@/hooks/useAudio";
import usePlayer from "@/hooks/usePlayer";
import { seekBy } from "@/hooks/usePlayerShortcuts";

const FOCUS =
  "rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";
const ICON_BUTTON = `flex h-11 w-11 items-center justify-center transition ${FOCUS}`;
const IDLE = "text-content-muted hover:text-white";

const formatTime = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

export const PlayPauseButton: React.FC<{ large?: boolean }> = ({ large }) => {
  const isPlaying = usePlayer((state) => state.isPlaying);
  const setIsPlaying = usePlayer((state) => state.setIsPlaying);
  const Icon = isPlaying ? BsPauseFill : BsPlayFill;

  return (
    <button
      onClick={() => setIsPlaying(!isPlaying)}
      aria-label={isPlaying ? "Pause" : "Play"}
      title="Play/pause (Space)"
      className={`flex shrink-0 items-center justify-center bg-white text-black transition hover:scale-105 ${FOCUS} ${
        large ? "h-16 w-16" : "h-11 w-11"
      }`}
    >
      <Icon size={large ? 40 : 28} aria-hidden="true" />
    </button>
  );
};

export const Transport: React.FC<{ large?: boolean }> = ({ large }) => {
  const isShuffled = usePlayer((state) => state.isShuffled);
  const repeat = usePlayer((state) => state.repeat);
  const toggleShuffle = usePlayer((state) => state.toggleShuffle);
  const cycleRepeat = usePlayer((state) => state.cycleRepeat);
  const playNext = usePlayer((state) => state.playNext);
  const playPrevious = usePlayer((state) => state.playPrevious);

  const RepeatIcon = repeat === "one" ? BsRepeat1 : BsRepeat;
  const modeSize = large ? 24 : 18;
  const stepSize = large ? 36 : 26;

  return (
    <div
      className={`flex items-center ${large ? "w-full justify-between" : "gap-x-2"}`}
    >
      <button
        onClick={toggleShuffle}
        aria-label="Shuffle"
        aria-pressed={isShuffled}
        title="Shuffle (S)"
        className={`${ICON_BUTTON} ${isShuffled ? "text-accent" : IDLE}`}
      >
        <BsShuffle size={modeSize} aria-hidden="true" />
      </button>
      <button
        onClick={playPrevious}
        aria-label="Previous track"
        title="Previous track (P)"
        className={`${ICON_BUTTON} ${IDLE}`}
      >
        <AiFillStepBackward size={stepSize} aria-hidden="true" />
      </button>
      <PlayPauseButton large={large} />
      <button
        // Explicit: advances even under repeat-one, so nobody is trapped.
        onClick={() => playNext(true)}
        aria-label="Next track"
        title="Next track (N)"
        className={`${ICON_BUTTON} ${IDLE}`}
      >
        <AiFillStepForward size={stepSize} aria-hidden="true" />
      </button>
      <button
        onClick={cycleRepeat}
        aria-label={`Repeat: ${repeat}`}
        title={`Repeat: ${repeat} (R)`}
        className={`${ICON_BUTTON} ${repeat === "off" ? IDLE : "text-accent"}`}
      >
        <RepeatIcon size={modeSize} aria-hidden="true" />
      </button>
    </div>
  );
};

interface TrackSliderProps extends RadixSlider.SliderProps {
  label: string;
  valueText: string;
}

const TrackSlider: React.FC<TrackSliderProps> = ({ label, valueText, ...props }) => (
  <RadixSlider.Root
    {...props}
    className="group relative flex h-5 w-full touch-none select-none items-center"
  >
    <RadixSlider.Track className="relative h-1 grow rounded-full bg-neutral-600">
      <RadixSlider.Range className="absolute h-full rounded-full bg-white group-hover:bg-accent" />
    </RadixSlider.Track>
    <RadixSlider.Thumb
      aria-label={label}
      aria-valuetext={valueText}
      className={`block h-3 w-3 bg-white ${FOCUS}`}
    />
  </RadixSlider.Root>
);

export const SeekBar: React.FC = () => {
  const { position, duration } = usePlaybackClock();
  const requestSeek = usePlayer((state) => state.requestSeek);
  // While dragging, the handle follows the pointer and the music carries on;
  // the seek happens once, on release.
  const [dragged, setDragged] = useState<number | null>(null);
  const shown = dragged ?? Math.min(position, duration);

  return (
    <div className="flex w-full items-center gap-x-3 text-xs tabular-nums text-content-muted">
      <span className="w-9 text-right">{formatTime(shown)}</span>
      <TrackSlider
        label="Seek"
        valueText={`${formatTime(shown)} of ${formatTime(duration)}`}
        value={[shown]}
        max={duration || 1}
        disabled={duration === 0}
        onValueChange={([value]) => setDragged(value)}
        onValueCommit={([value]) => {
          setDragged(null);
          requestSeek(value);
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
          event.preventDefault();
          seekBy(event.key === "ArrowRight" ? 5 : -5);
        }}
      />
      <span className="w-9">{formatTime(duration)}</span>
    </div>
  );
};

/** A thin, display-only line for the compact mobile bar. */
export const ProgressLine: React.FC = () => {
  const { position, duration } = usePlaybackClock();
  return (
    <div aria-hidden="true" className="h-0.5 w-full bg-surface-hover">
      <div
        className="h-full bg-accent"
        style={{ width: `${duration > 0 ? (position / duration) * 100 : 0}%` }}
      />
    </div>
  );
};

export const VolumeControl: React.FC = () => {
  const volume = usePlayer((state) => state.volume);
  const setVolume = usePlayer((state) => state.setVolume);
  const toggleMute = usePlayer((state) => state.toggleMute);
  const Icon = volume === 0 ? HiSpeakerXMark : HiSpeakerWave;

  return (
    <div className="flex w-36 items-center gap-x-1">
      <button
        onClick={toggleMute}
        aria-label={volume === 0 ? "Unmute" : "Mute"}
        title="Mute (M)"
        className={`${ICON_BUTTON} shrink-0 ${IDLE}`}
      >
        <Icon size={22} aria-hidden="true" />
      </button>
      <TrackSlider
        label="Volume"
        valueText={`${Math.round(volume * 100)}%`}
        value={[volume]}
        max={1}
        step={0.05}
        onValueChange={([value]) => setVolume(value)}
      />
    </div>
  );
};
