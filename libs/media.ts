const MEDIA_URL = process.env.NEXT_PUBLIC_MEDIA_URL ?? "";

/**
 * Imported songs and covers live on the media host (see media/), uploads in
 * Supabase Storage. Uploaded paths always start with the uploader's id, so the
 * prefix cannot clash. Null means the path belongs to Supabase.
 */
export const getLibraryUrl = (path: string) =>
  path.startsWith("library/") ? `${MEDIA_URL}/${path}` : null;
