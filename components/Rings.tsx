export interface RingPerson {
  id: string;
  name: string;
}

const MAX_SHOWN = 8;

/**
 * Earshot's one signature: sound spreading out, and who can hear it. The
 * listeners sit evenly around whatever is in the middle.
 */
const Rings: React.FC<{
  people?: RingPerson[];
  children?: React.ReactNode;
  className?: string;
}> = ({ people = [], children, className = "" }) => {
  const shown = people.slice(0, MAX_SHOWN);

  return (
    <div className={`relative aspect-square ${className}`}>
      <span aria-hidden="true">
        <span className="absolute inset-0 rounded-full bg-ring-1" />
        <span className="absolute inset-[13%] rounded-full bg-ring-2" />
        <span className="absolute inset-[26%] rounded-full bg-ring-3" />
        {/* Keyed, so it plays again when somebody arrives. */}
        <span
          key={people.length}
          className="absolute inset-0 animate-ripple rounded-full border-4 border-sun"
        />
      </span>
      <div className="absolute inset-[31%] rounded-full bg-sun p-[3%] text-on-sun">
        {children}
      </div>
      {shown.length > 0 && (
        <ul aria-label="Listening now">
          {shown.map((person, index) => {
            const angle = (index / shown.length) * 2 * Math.PI - Math.PI / 2;
            return (
              <li
                key={person.id}
                className="absolute flex w-20 -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-y-1 text-xs font-semibold"
                style={{
                  left: `${50 + 41 * Math.cos(angle)}%`,
                  top: `${50 + 41 * Math.sin(angle)}%`,
                }}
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
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default Rings;
