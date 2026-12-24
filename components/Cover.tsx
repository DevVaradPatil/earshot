"use client";

import Image from "next/image";
import { twMerge } from "tailwind-merge";

import useLoadImage from "@/hooks/useLoadImage";

interface CoverProps {
  item: { image_path: string | null } | null;
  /** How wide it is drawn, so the browser fetches the right size. */
  sizes: string;
  className?: string;
  /** For covers that are on screen first, which should not wait their turn. */
  eager?: boolean;
}

/** Square artwork. Decorative: the title is always written next to it. */
const Cover: React.FC<CoverProps> = ({ item, sizes, className, eager }) => {
  const url = useLoadImage(item);
  return (
    <span
      className={twMerge(
        "relative block aspect-square shrink-0 overflow-hidden rounded-md bg-raised",
        className
      )}
    >
      <Image
        src={url || "/images/cover.png"}
        alt=""
        fill
        sizes={sizes}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : "auto"}
        className="object-cover transition duration-500 ease-out group-hover:scale-105"
      />
    </span>
  );
};

export default Cover;
