import toast from "react-hot-toast";

/** The phone's own share sheet where there is one, else the clipboard. */
export const shareLink = async (title: string, path: string) => {
  const url = new URL(path, window.location.origin).href;
  if (navigator.share) {
    return navigator.share({ title, url }).catch(() => {
      // closed without sharing
    });
  }
  try {
    await navigator.clipboard.writeText(url);
    toast.success("Link copied");
  } catch {
    toast.error("Could not copy. Share the address of this page instead.");
  }
};
