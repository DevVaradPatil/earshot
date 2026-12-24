import useAuthModal from "./useAuthModel";
import useUploadModal from "./useUploadModal";
import { useUser } from "./useUser";

/** Opens the upload form, or the login form first. */
const useUpload = () => {
  const { user } = useUser();
  const openAuth = useAuthModal((state) => state.onOpen);
  const openUpload = useUploadModal((state) => state.onOpen);
  return user ? openUpload : openAuth;
};

export default useUpload;
