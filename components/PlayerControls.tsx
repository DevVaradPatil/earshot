"use client";

import { useState } from "react";
import * as RadixSlider from "@radix-ui/react-slider";
import {
  LuPause,
  LuPlay,
  LuRepeat,
  LuRepeat1,
  LuShuffle,
  LuSkipBack,
  LuSkipForward,
  LuVolume2,
  LuVolumeX,
} from "react-icons/lu";

import IconButton from "./IconButton";
import { usePlaybackClock } from "@/hooks/useAudio";
import usePlayer from "@/hooks/usePlayer";
import { seekBy } from "@/hooks/usePlayerShortcuts";
import { formatTime } from "@/libs/helpers";

/** A mode that is switched on: a filled spot, not only a colour change. */
const ON = "bg-hover text-active hover:text-active";

export const PlayPauseButton: React.FC<{ large?: boolean }> = ({ large }) => {
  const isPlaying = usePlayer((state) => state.isPlaying);
  const setIsPlaying = usePlayer((state) => state.setIsPlaying);

  return (
    <IconButton
      icon={isPlaying ? LuPause : LuPlay}
      label={isPlaying ? "Pause" : "Play"}
      title="Play/pause (Space)"
      size={large ? 30 : 22}
      onClick={() => setIsPlaying(!isPlaying)}
      className={`bg-sun text-on-sun hover:scale-105 hover:text-on-sun [&_svg]:fill-current ${
        large ? "h-16 w-16" : ""
      }`}
    />
  );
};

export const Transport: React.FC<{ large?: boolean }> = ({ large }) => {
  const isShuffled = usePlayer((state) => state.isShuffled);
  const repeat = usePlayer((state) => state.repeat);
  const toggleShuffle = usePlayer((state) => state.toggleShuffle);
  const cycleRepeat = usePlayer((state) => state.cycleRepeat);
  const playNext = usePlayer((state) => state.playNext);
  const playPrevious = usePlayer((state) => state.playPrevious);

  const modeSize = large ? 24 : 20;
  const stepSize = large ? 32 : 24;

  return (
    <div
      className={`flex items-center ${large ? "w-full justify-between" : "gap-x-2"}`}
    >
      <IconButton
        icon={LuShuffle}
        label="Shuffle"
        aria-pressed={isShuffled}
        title="Shuffle (S)"
        size={modeSize}
        onClick={toggleShuffle}
        className={isShuffled ? ON : ""}
      />
      <IconButton
        icon={LuSkipBack}
        label="Previous track"
        title="Previous track (P)"
        size={stepSize}
        onClick={playPrevious}
        className="[&_svg]:fill-current"
      />
      <PlayPauseButton large={large} />
      <IconButton
        icon={LuSkipForward}
        label="Next track"
        title="Next track (N)"
        size={stepSize}
        // Explicit: advances even under repeat-one, so nobody is trapped.
        onClick={() => playNext(true)}
        className="[&_svg]:fill-current"
      />
      <IconButton
        icon={repeat === "one" ? LuRepeat1 : LuRepeat}
        label={`Repeat: ${repeat}`}
        title={`Repeat: ${repeat} (R)`}
        size={modeSize}
        onClick={cycleRepeat}
        className={repeat === "off" ? "" : ON}
      />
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
    className="relative flex h-5 w-full touch-none select-none items-center"
  >
    <RadixSlider.Track className="relative h-1 grow rounded-full bg-line">
      <RadixSlider.Range className="absolute h-full rounded-full bg-primary" />
    </RadixSlider.Track>
    <RadixSlider.Thumb
      aria-label={label}
      aria-valuetext={valueText}
      className="block h-3.5 w-3.5 rounded-full bg-primary"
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
    <div className="flex w-full items-center gap-x-3 text-xs tabular-nums text-muted">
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
    <div aria-hidden="true" className="h-0.5 w-full bg-line">
      <div
        className="h-full bg-primary"
        style={{ width: `${duration > 0 ? (position / duration) * 100 : 0}%` }}
      />
    </div>
  );
};

export const VolumeControl: React.FC = () => {
  const volume = usePlayer((state) => state.volume);
  const setVolume = usePlayer((state) => state.setVolume);
  const toggleMute = usePlayer((state) => state.toggleMute);

  return (
    <div className="flex w-36 items-center gap-x-1">
      <IconButton
        icon={volume === 0 ? LuVolumeX : LuVolume2}
        label={volume === 0 ? "Unmute" : "Mute"}
        title="Mute (M)"
        onClick={toggleMute}
      />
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
