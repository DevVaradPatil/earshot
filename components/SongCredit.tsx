import { Song } from "@/types";

const LINK = "rounded-sm underline hover:text-content";

/** The credit an open licence requires. Uploaded songs have none to show. */
const SongCredit: React.FC<{ song: Song; className?: string }> = ({
  song,
  className = "",
}) => {
  if (!song.license || !song.license_url || !song.source_url) return null;
  return (
    <p className={`truncate text-xs text-muted ${className}`}>
      <a href={song.source_url} target="_blank" rel="noreferrer" className={LINK}>
        Source
      </a>
      {" · "}
      <a href={song.license_url} target="_blank" rel="noreferrer" className={LINK}>
        {song.license}
      </a>
    </p>
  );
};

export default SongCredit;
