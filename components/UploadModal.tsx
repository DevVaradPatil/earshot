"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import Button from "./Button";
import { Field } from "./Input";
import Modal from "./Modal";
import SongFields from "./SongFields";
import { createSong } from "@/actions/mutations";
import useSubscribeModal from "@/hooks/useSubscribeModal";
import { useSupabaseClient } from "@/hooks/useSupabase";
import useUploadModal from "@/hooks/useUploadModal";
import { useUser } from "@/hooks/useUser";
import {
  ALLOWED_IMAGE_TYPES,
  buildObjectKey,
  chosenFile,
  readDuration,
  songFormSchema,
  validateFile,
} from "@/libs/uploadValidation";

const UploadModal = () => {
  const { isOpen, onClose } = useUploadModal();
  const openSubscribe = useSubscribeModal((state) => state.onOpen);
  const { user, subscription } = useUser();
  const supabase = useSupabaseClient();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [quota, setQuota] = useState<{ used: number; limit: number } | null>(null);
  const userId = user?.id;

  // Asked on opening, so nobody fills in a form that would then be refused.
  useEffect(() => {
    if (!isOpen || !userId) return;
    let cancelled = false;
    Promise.all([
      supabase
        .from("songs")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId),
      supabase.rpc("upload_limit"),
    ]).then(([songs, limit]) => {
      if (cancelled || songs.count === null || !limit.data) return;
      setQuota({ used: songs.count, limit: limit.data });
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, userId, supabase]);

  const isFull = quota !== null && quota.used >= quota.limit;

  const upload = async (form: FormData): Promise<string | null> => {
    if (!userId) return "Log in to upload.";
    const fields = songFormSchema.safeParse(Object.fromEntries(form));
    if (!fields.success) return fields.error.issues[0].message;

    const songFile = chosenFile(form, "song");
    const imageFile = chosenFile(form, "image");
    const problem =
      validateFile(songFile, "audio") ??
      (imageFile && validateFile(imageFile, "image"));
    if (problem) return problem;

    const { title } = fields.data;
    const songPath = buildObjectKey(userId, title, songFile!);
    const { error: songError } = await supabase.storage
      .from("songs")
      .upload(songPath, songFile!);
    if (songError) return "The song could not be uploaded. Please try again.";

    // From here on a failure has to take the files away again: they count
    // towards the limit even without a song.
    const imagePath = imageFile && buildObjectKey(userId, title, imageFile);
    const undo = async (message: string) => {
      await supabase.storage.from("songs").remove([songPath]);
      if (imagePath) await supabase.storage.from("images").remove([imagePath]);
      return message;
    };

    if (imagePath) {
      const { error } = await supabase.storage
        .from("images")
        .upload(imagePath, imageFile);
      if (error) return undo("The cover could not be uploaded. Please try again.");
    }

    const result = await createSong({
      ...fields.data,
      songPath,
      imagePath: imagePath ?? null,
      durationSeconds: await readDuration(songFile!),
    }).catch(() => ({ error: "Something went wrong. Please try again." }));
    return "error" in result ? undo(result.error) : null;
  };

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsLoading(true);
    const problem = await upload(form).catch(
      () => "Something went wrong. Please try again."
    );
    setIsLoading(false);
    if (problem) return toast.error(problem);

    toast.success("Song uploaded");
    onClose();
    router.refresh();
  };

  return (
    <Modal
      title="Upload a song"
      description="Only upload music you have the right to share. Everyone can hear it."
      isOpen={isOpen}
      onChange={(open) => !open && !isLoading && onClose()}
    >
      {quota && (
        <p role="status" className="mb-4 rounded-lg bg-raised p-3 text-sm">
          You have used {quota.used} of {quota.limit} uploads.
          {isFull && " Delete a song to make room."}
          {isFull && !subscription && " Premium gives you more."}
        </p>
      )}
      {isFull ? (
        !subscription && (
          <Button
            className="w-full"
            onClick={() => {
              onClose();
              openSubscribe();
            }}
          >
            See Premium
          </Button>
        )
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-y-4">
          <SongFields disabled={isLoading} />
          <Field
            id="song-file"
            name="song"
            label="MP3 file (up to 20 MB)"
            type="file"
            accept="audio/mpeg,.mp3"
            required
            disabled={isLoading}
          />
          <Field
            id="song-image"
            name="image"
            label="Cover image (optional)"
            type="file"
            accept={ALLOWED_IMAGE_TYPES.join()}
            disabled={isLoading}
          />
          <Button disabled={isLoading} type="submit">
            {isLoading ? "Uploading…" : "Upload song"}
          </Button>
        </form>
      )}
    </Modal>
  );
};

export default UploadModal;
