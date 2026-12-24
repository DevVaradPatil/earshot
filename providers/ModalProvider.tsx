"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

import AuthModal from "@/components/AuthModal";
import usePlaylistModal from "@/hooks/usePlaylistModal";
import useSubscribeModal from "@/hooks/useSubscribeModal";
import useUploadModal from "@/hooks/useUploadModal";
import { ProductWithPrice } from "@/types";

// Most visits never open these, so their code is fetched when they do.
const PlaylistModal = dynamic(() => import("@/components/PlaylistModal"));
const SubscribeModal = dynamic(() => import("@/components/SubscribeModal"));
const UploadModal = dynamic(() => import("@/components/UploadModal"));

/** True from the first opening on, so that closing can still be animated. */
const useOpened = (isOpen: boolean) => {
  const [opened, setOpened] = useState(isOpen);
  if (isOpen && !opened) setOpened(true);
  return opened || isOpen;
};

const ModalProvider: React.FC<{ products: ProductWithPrice[] }> = ({ products }) => {
  const showPlaylist = useOpened(usePlaylistModal((state) => state.isOpen));
  const showSubscribe = useOpened(useSubscribeModal((state) => state.isOpen));
  const showUpload = useOpened(useUploadModal((state) => state.isOpen));

  return (
    <>
      {/* Always present: it also listens for password reset links. */}
      <AuthModal />
      {showUpload && <UploadModal />}
      {showSubscribe && <SubscribeModal products={products} />}
      {showPlaylist && <PlaylistModal />}
    </>
  );
};

export default ModalProvider;
