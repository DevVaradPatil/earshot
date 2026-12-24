"use client";

import useAuthModal from "@/hooks/useAuthModel";
import { useUser } from "@/hooks/useUser";
import { useLikedSongs } from "@/hooks/useLikedSongs";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LuHeart } from "react-icons/lu";

import IconButton from "./IconButton";

interface LikeButtonProps {
  songId: number;
}

const LikeButton: React.FC<LikeButtonProps> = ({ songId }) => {
  const router = useRouter();
  const authModal = useAuthModal();
  const { user } = useUser();
  // Reads from the page-level set rather than issuing its own query.
  const { isLiked, toggleLike } = useLikedSongs();

  const liked = isLiked(songId);
  // Only a press pops the heart, not the likes arriving with the page.
  const [pressed, setPressed] = useState(false);

  const handleLike = async () => {
    if (!user) {
      return authModal.onOpen();
    }
    setPressed(true);
    await toggleLike(songId);
    router.refresh();
  };

  return (
    <IconButton
      icon={LuHeart}
      label={liked ? "Remove from liked songs" : "Add to liked songs"}
      aria-pressed={liked}
      onClick={handleLike}
      className={
        liked
          ? `text-active hover:text-active [&_svg]:fill-current ${pressed ? "[&_svg]:animate-pop" : ""}`
          : ""
      }
    />
  );
};

export default LikeButton;
