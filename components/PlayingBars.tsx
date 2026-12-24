"use client";

import usePlayer from "@/hooks/usePlayer";

const DELAYS = ["-0.9s", "-0.3s", "-0.6s"];

/** Marks the current song. The bars move while it plays and rest when paused. */
const PlayingBars: React.FC<{ className?: string }> = ({ className = "h-4 w-4" }) => {
  const isPlaying = usePlayer((state) => state.isPlaying);
  return (
    <span aria-hidden="true" className={`flex items-end justify-between ${className}`}>
      {DELAYS.map((animationDelay) => (
        <span
          key={animationDelay}
          className="h-full w-[24%] origin-bottom scale-y-40 animate-bar rounded-full bg-current"
          style={{
            animationDelay,
            animationPlayState: isPlaying ? "running" : "paused",
          }}
        />
      ))}
    </span>
  );
};

export default PlayingBars;
