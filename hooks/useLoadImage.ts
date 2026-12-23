import { useSupabaseClient } from "@/hooks/useSupabase";
import { getLibraryUrl } from "@/libs/media";

const useLoadImage = (entityWithImage: { image_path: string | null } | null) => {
  const supabaseClient = useSupabaseClient();

  if (!entityWithImage?.image_path) {
    return null;
  }

  const libraryUrl = getLibraryUrl(entityWithImage.image_path);
  if (libraryUrl) return libraryUrl;

  const { data: imageData } = supabaseClient.storage
    .from("images")
    .getPublicUrl(entityWithImage.image_path);

  return imageData ? imageData.publicUrl : null;
};

export default useLoadImage;
