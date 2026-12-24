import useAuthModal from "./useAuthModel";
import useSubscribeModal from "./useSubscribeModal";
import useUploadModal from "./useUploadModal";
import { useUser } from "./useUser";

/** Opens the upload form, or whatever has to happen first. */
const useUpload = () => {
  const { user, subscription } = useUser();
  const openAuth = useAuthModal((state) => state.onOpen);
  const openSubscribe = useSubscribeModal((state) => state.onOpen);
  const openUpload = useUploadModal((state) => state.onOpen);

  return () => {
    if (!user) return openAuth();
    if (!subscription) return openSubscribe();
    openUpload();
  };
};

export default useUpload;
