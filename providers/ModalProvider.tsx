"use client";

import dynamic from "next/dynamic";

import AuthModal from "@/components/AuthModal";
import usePlaylistModal from "@/hooks/usePlaylistModal";
import useSubscribeModal from "@/hooks/useSubscribeModal";
import useUploadModal from "@/hooks/useUploadModal";
import { ProductWithPrice } from "@/types";

// Most visits never open these, so their code is fetched when they do.
const PlaylistModal = dynamic(() => import("@/components/PlaylistModal"));
const SubscribeModal = dynamic(() => import("@/components/SubscribeModal"));
const UploadModal = dynamic(() => import("@/components/UploadModal"));

const ModalProvider: React.FC<{ products: ProductWithPrice[] }> = ({ products }) => {
  const isPlaylistOpen = usePlaylistModal((state) => state.isOpen);
  const isSubscribeOpen = useSubscribeModal((state) => state.isOpen);
  const isUploadOpen = useUploadModal((state) => state.isOpen);

  return (
    <>
      {/* Always present: it also listens for password reset links. */}
      <AuthModal />
      {isUploadOpen && <UploadModal />}
      {isSubscribeOpen && <SubscribeModal products={products} />}
      {isPlaylistOpen && <PlaylistModal />}
    </>
  );
};

export default ModalProvider;
