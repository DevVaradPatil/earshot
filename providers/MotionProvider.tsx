"use client";

import { LazyMotion, MotionConfig } from "motion/react";

const loadFeatures = () => import("@/libs/motionFeatures").then((mod) => mod.default);

/**
 * Lets components use `m.*` from "motion/react-m". The animation code arrives
 * after the page does, so nothing in the first render may start out hidden.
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
