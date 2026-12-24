"use client";

import { LazyMotion, MotionConfig } from "motion/react";

// Screen readers press buttons with a click alone, without the others.
const FIRST_SIGNS = ["pointermove", "pointerdown", "keydown", "click"];

/**
 * Resolves when somebody starts using the page. Everything that moves is an
 * answer to that, except in a room, where other people come and go.
 */
const inUse = () =>
  new Promise<void>((resolve) => {
    if (window.location.pathname.startsWith("/room/")) return resolve();
    for (const sign of FIRST_SIGNS) {
      window.addEventListener(sign, () => resolve(), { once: true, passive: true });
    }
  });

const loadFeatures = async () => {
  await inUse();
  return (await import("@/libs/motionFeatures")).default;
};

/**
 * Lets components use `m.*` from "motion/react-m". The animation code arrives
 * once the page is in use, so nothing in the first render may start out hidden.
 */
const MotionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <LazyMotion features={loadFeatures} strict>
    <MotionConfig
      reducedMotion="user"
      transition={{ type: "spring", stiffness: 420, damping: 36 }}
    >
      {children}
    </MotionConfig>
  </LazyMotion>
);

export default MotionProvider;
