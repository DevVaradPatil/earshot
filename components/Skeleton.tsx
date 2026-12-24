import { CardGrid } from "./Page";

/** A grey stand-in for something that is loading. */
const Block: React.FC<{ className: string }> = ({ className }) => (
  <div
    aria-hidden="true"
    className={`relative overflow-hidden rounded-md bg-raised after:absolute after:inset-0 after:-translate-x-full after:animate-shimmer after:bg-linear-to-r after:from-transparent after:via-content/5 after:to-transparent ${className}`}
  />
);

/**
 * Loading placeholders in the shape of what is arriving, so nothing jumps.
 * A screen reader hears the label once instead of a wall of empty boxes.
 */
export const SkeletonPage: React.FC<{
  variant?: "grid" | "list";
  label?: string;
}> = ({ variant = "grid", label = "Loading" }) => (
  <div
    role="status"
    aria-busy="true"
    className="mx-auto w-full max-w-7xl px-4 pt-2 md:px-8"
  >
    <span className="sr-only">{label}</span>
    <Block className="mb-8 h-9 w-56" />
    {variant === "grid" ? (
      <CardGrid>
        {Array.from({ length: 12 }, (_, i) => (
          <li key={i}>
            <Block className="aspect-square w-full" />
            <Block className="mt-3 h-4 w-3/4" />
            <Block className="mt-2 h-3 w-1/2" />
          </li>
        ))}
      </CardGrid>
    ) : (
      Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="mb-3 flex items-center gap-x-4">
          <Block className="h-12 w-12 shrink-0" />
          <div className="flex-1">
            <Block className="h-4 w-1/3" />
            <Block className="mt-2 h-3 w-1/5" />
          </div>
        </div>
      ))
    )}
  </div>
);
