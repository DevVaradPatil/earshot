import Link from "next/link";

import Cover from "./Cover";
import { CARD_SIZES } from "./SongItem";
import { Playlist } from "@/types";

const PlaylistCard: React.FC<{ data: Playlist }> = ({ data }) => (
  <li>
    <Link href={`/playlist/${data.id}`} className="block rounded-md">
      <Cover item={data} sizes={CARD_SIZES} />
      <span className="mt-3 block truncate font-semibold">{data.name}</span>
      <span className="block truncate text-sm text-muted">{data.desc}</span>
    </Link>
  </li>
);

export default PlaylistCard;
