/** Letters widen from left to right, like a sound getting closer. */
const LETTERS = [
  ["E", 60],
  ["a", 72],
  ["r", 86],
  ["s", 100],
  ["h", 116],
  ["o", 132],
  ["t", 150],
] as const;

const Logo: React.FC<{ className?: string }> = ({ className = "" }) => (
  <span className={`inline-flex font-display leading-none font-bold ${className}`}>
    <span className="sr-only">Earshot</span>
    {LETTERS.map(([letter, width]) => (
      <span key={letter} aria-hidden="true" style={{ fontStretch: `${width}%` }}>
        {letter}
      </span>
    ))}
  </span>
);

export default Logo;
