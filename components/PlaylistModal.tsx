"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import Button from "./Button";
import { Field } from "./Input";
import Modal from "./Modal";
import { savePlaylist } from "@/actions/mutations";
import usePlaylistModal from "@/hooks/usePlaylistModal";
import { useSupabaseClient } from "@/hooks/useSupabase";
import { useUser } from "@/hooks/useUser";
import {
  ALLOWED_IMAGE_TYPES,
  buildObjectKey,
  chosenFile,
  playlistFormSchema,
  validateFile,
} from "@/libs/uploadValidation";

/** Makes a playlist, or edits the one it was opened with. */
const PlaylistModal = () => {
  const { isOpen, playlist, onClose } = usePlaylistModal();
  const { user } = useUser();
  const supabase = useSupabaseClient();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  const save = async (form: FormData): Promise<{ id: number } | { error: string }> => {
    if (!user) return { error: "Log in to make a playlist." };
    const fields = playlistFormSchema.safeParse(Object.fromEntries(form));
    if (!fields.success) return { error: fields.error.issues[0].message };

    let imagePath: string | undefined;
    const imageFile = chosenFile(form, "image");
    if (imageFile) {
      const problem = validateFile(imageFile, "image");
      if (problem) return { error: problem };
      imagePath = buildObjectKey(user.id, fields.data.name, imageFile);
      const { error } = await supabase.storage
        .from("images")
        .upload(imagePath, imageFile);
      if (error) return { error: "The cover could not be uploaded. Please try again." };
    }

    return savePlaylist({
      ...fields.data,
      id: playlist?.id,
      isPublic: form.has("public"),
      imagePath,
    });
  };

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsLoading(true);
    const result = await save(form).catch(() => ({
      error: "Something went wrong. Please try again.",
    }));
    setIsLoading(false);
    if ("error" in result) return toast.error(result.error);

    toast.success(playlist ? "Playlist saved" : "Playlist created");
    onClose();
    if (!playlist) router.push(`/playlist/${result.id}`);
    // Also after moving to the new page, or the sidebar would not list it.
    router.refresh();
  };

  return (
    <Modal
      title={playlist ? "Edit playlist" : "New playlist"}
      description="Only the name is needed. You can change everything later."
      isOpen={isOpen}
      onChange={(open) => !open && !isLoading && onClose()}
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-y-4">
        <Field
          id="playlist-name"
          name="name"
          label="Name"
          required
          maxLength={120}
          defaultValue={playlist?.name}
          disabled={isLoading}
        />
        <Field
          id="playlist-desc"
          name="desc"
          label="Description (optional)"
          maxLength={500}
          defaultValue={playlist?.desc ?? ""}
          disabled={isLoading}
        />
        <Field
          id="playlist-image"
          name="image"
          label={playlist?.image_path ? "New cover (optional)" : "Cover (optional)"}
          type="file"
          accept={ALLOWED_IMAGE_TYPES.join()}
          disabled={isLoading}
        />
        <label className="flex min-h-11 items-center gap-x-3">
          <input
            type="checkbox"
            name="public"
            defaultChecked={playlist?.is_public}
            disabled={isLoading}
            className="h-5 w-5 accent-(--active)"
          />
          Public: anyone can open and play it
        </label>
        <Button disabled={isLoading} type="submit">
          {isLoading ? "Saving…" : playlist ? "Save" : "Create playlist"}
        </Button>
      </form>
    </Modal>
  );
};

export default PlaylistModal;
