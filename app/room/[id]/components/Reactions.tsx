import { REACTIONS, ReactionEmoji } from "@/libs/reactions";

const Reactions: React.FC<{ onReact: (emoji: ReactionEmoji) => void }> = ({
  onReact,
}) => (
  <div role="group" aria-label="React for everyone" className="flex gap-x-1">
    {Object.entries(REACTIONS).map(([emoji, name]) => (
      <button
        key={emoji}
        type="button"
        aria-label={`Send ${name}`}
        onClick={() => onReact(emoji as ReactionEmoji)}
        className="h-11 w-11 rounded-full text-xl transition hover:-translate-y-0.5 hover:bg-raised active:scale-75"
      >
        {emoji}
      </button>
    ))}
  </div>
);

export default Reactions;
