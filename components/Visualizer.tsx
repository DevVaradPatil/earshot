"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

import usePlayer from "@/hooks/usePlayer";
import { readLevels, stopReading } from "@/libs/analyser";

const BARS = 72;
/** Where the bars start, as a share of the radius: just outside the middle. */
const INNER = 0.42;

/**
 * The music as bars around the middle of the rings. Low notes are at the
 * bottom and both halves mirror each other, so it stays balanced.
 */
const Visualizer: React.FC = () => {
  const ref = useRef<HTMLCanvasElement>(null);
  const isPlaying = usePlayer((state) => state.isPlaying);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    const draw = canvas?.getContext("2d");
    if (!canvas || !draw || !isPlaying || reduceMotion) return;

    const levels = new Uint8Array(512);
    const color = getComputedStyle(canvas).color;
    let frame = 0;

    const paint = () => {
      frame = requestAnimationFrame(paint);
      const size = canvas.clientWidth * window.devicePixelRatio;
      // Also clears it.
      canvas.width = size;
      canvas.height = size;
      if (!readLevels(levels)) return;

      const radius = size / 2;
      draw.translate(radius, radius);
      draw.strokeStyle = color;
      draw.lineCap = "round";
      draw.lineWidth = (2 * Math.PI * radius * INNER) / BARS / 2;
      for (let bar = 0; bar < BARS; bar++) {
        const step = Math.min(bar, BARS - 1 - bar) / (BARS / 2);
        // Music sits mostly in the lower pitches, so give those more room.
        const level = levels[Math.floor(2 + step ** 1.8 * 260)] / 255;
        const angle = ((bar + 0.5) / BARS) * 2 * Math.PI + Math.PI / 2;
        const end = radius * (INNER + level ** 1.6 * 0.5);
        draw.globalAlpha = 0.55 + level * 0.45;
        draw.beginPath();
        draw.moveTo(Math.cos(angle) * radius * INNER, Math.sin(angle) * radius * INNER);
        draw.lineTo(Math.cos(angle) * end, Math.sin(angle) * end);
        draw.stroke();
      }
    };
    frame = requestAnimationFrame(paint);

    return () => {
      cancelAnimationFrame(frame);
      draw.reset();
      stopReading();
    };
  }, [isPlaying, reduceMotion]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="absolute inset-0 h-full w-full text-sun"
    />
  );
};

export default Visualizer;
