"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";

import usePlayer from "@/hooks/usePlayer";

export interface RingPerson {
  id: string;
  name: string;
}

const MAX_SHOWN = 8;
const WAVE_DELAYS = ["0s", "1.2s", "2.4s"];

/**
 * Earshot's one signature: sound spreading out, and who can hear it. The
 * listeners sit evenly around whatever is in the middle, and make room when
 * somebody joins. Waves travel outwards for as long as music plays.
 */
const Rings: React.FC<{
  people?: RingPerson[];
  children?: React.ReactNode;
  className?: string;
}> = ({ people = [], children, className = "" }) => {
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
      <div className="absolute inset-[31%] rounded-full bg-sun p-[3%] text-on-sun">
        {children}
      </div>
      <ul aria-label="Listening now" hidden={shown.length === 0}>
        <AnimatePresence>
          {shown.map((person, index) => {
            const angle = (index / shown.length) * 2 * Math.PI - Math.PI / 2;
            const place = {
              left: `${50 + 41 * Math.cos(angle)}%`,
              top: `${50 + 41 * Math.sin(angle)}%`,
            };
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
    </div>
  );
};

export default Rings;
