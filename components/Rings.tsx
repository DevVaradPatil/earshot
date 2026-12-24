"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";

import Visualizer from "./Visualizer";
import usePlayer from "@/hooks/usePlayer";
import type { Reaction } from "@/libs/reactions";

export interface RingPerson {
  id: string;
  name: string;
}

const MAX_SHOWN = 8;
const WAVE_DELAYS = ["0s", "1.2s", "2.4s"];

/** Where somebody sits, evenly spaced and starting at the top. */
const seat = (index: number, count: number) => {
  const angle = (index / count) * 2 * Math.PI - Math.PI / 2;
  return {
    left: `${50 + 41 * Math.cos(angle)}%`,
    top: `${50 + 41 * Math.sin(angle)}%`,
  };
};

/**
 * Earshot's one signature: sound spreading out, and who can hear it. The
 * listeners sit evenly around whatever is in the middle, and make room when
 * somebody joins. Waves travel outwards for as long as music plays.
 */
const Rings: React.FC<{
  people?: RingPerson[];
  reactions?: Reaction[];
  /** Draw the music around the middle. */
  visualize?: boolean;
  children?: React.ReactNode;
  className?: string;
}> = ({ people = [], reactions = [], visualize, children, className = "" }) => {
  const isPlaying = usePlayer((state) => state.isPlaying);
  const shown = people.slice(0, MAX_SHOWN);

  return (
    <div className={`relative aspect-square ${className}`}>
      <span aria-hidden="true">
        <span className="absolute inset-0 animate-bloom rounded-full bg-ring-1 [animation-delay:0.16s]" />
        <span className="absolute inset-[13%] animate-bloom rounded-full bg-ring-2 [animation-delay:0.08s]" />
        <span className="absolute inset-[26%] animate-bloom rounded-full bg-ring-3" />
        {isPlaying &&
          WAVE_DELAYS.map((animationDelay) => (
            <span
              key={animationDelay}
              className="absolute inset-0 animate-wave rounded-full border-3 border-sun"
              style={{ animationDelay }}
            />
          ))}
        {/* Keyed, so it plays again when somebody arrives. */}
        <span
          key={people.length}
          className="absolute inset-0 animate-ripple rounded-full border-4 border-sun"
        />
      </span>
      {visualize && <Visualizer />}
      <div className="absolute inset-[31%] rounded-full bg-sun p-[3%] text-on-sun">
        {children}
      </div>
      <ul aria-label="Listening now" hidden={shown.length === 0}>
        <AnimatePresence>
          {shown.map((person, index) => {
            const place = seat(index, shown.length);
            return (
              <m.li
                key={person.id}
                initial={{ ...place, scale: 0 }}
                animate={{ ...place, scale: 1 }}
                exit={{ scale: 0 }}
                transition={{ type: "spring", stiffness: 260, damping: 20 }}
                className="absolute flex w-20 -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-y-1 text-xs font-semibold"
              >
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm text-on-primary lg:h-10 lg:w-10 lg:text-base"
                >
                  {person.name.charAt(0).toUpperCase()}
                </span>
                {/* Too tight for names on a phone, but still read out. */}
                <span className="max-w-full truncate max-lg:sr-only">
                  {person.name}
                </span>
              </m.li>
            );
          })}
        </AnimatePresence>
      </ul>
      <span aria-hidden="true">
        {reactions.map(({ key, emoji, userId }) => {
          const index = shown.findIndex((person) => person.id === userId);
          return (
            <span
              key={key}
              className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2 animate-float text-3xl"
              // From the middle, for somebody there was no seat for.
              style={
                index < 0 ? { left: "50%", top: "50%" } : seat(index, shown.length)
              }
            >
              {emoji}
            </span>
          );
        })}
      </span>
    </div>
  );
};

export default Rings;
