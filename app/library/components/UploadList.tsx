"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import { LuPencil } from "react-icons/lu";

import { deleteSong, updateSong } from "@/actions/mutations";
import Button from "@/components/Button";
import ConfirmDelete from "@/components/ConfirmDelete";
import IconButton from "@/components/IconButton";
import Modal from "@/components/Modal";
import SongFields from "@/components/SongFields";
import TrackList from "@/components/TrackList";
import usePlayer from "@/hooks/usePlayer";
import { songFormSchema } from "@/libs/uploadValidation";
import { Song } from "@/types";

/** Your own uploads, with a way to change or remove each one. */
const UploadList: React.FC<{ songs: Song[] }> = ({ songs }) => {
  const router = useRouter();
  const removeFromQueue = usePlayer((state) => state.removeFromQueue);
  const [editing, setEditing] = useState<Song | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = songFormSchema.safeParse(
      Object.fromEntries(new FormData(event.currentTarget))
    );
    if (!fields.success) return toast.error(fields.error.issues[0].message);

    setIsSaving(true);
    const result = await updateSong(editing!.id, fields.data).catch(() => ({
      error: "Something went wrong. Please try again.",
    }));
    setIsSaving(false);
    if ("error" in result) return toast.error(result.error);
    toast.success("Song saved");
    setIsOpen(false);
    router.refresh();
  };

  return (
    <>
      <TrackList
        songs={songs}
        rowActions={(song) => (
          <>
            <IconButton
              icon={LuPencil}
              label={`Edit ${song.title}`}
              size={18}
              onClick={() => {
                setEditing(song);
                setIsOpen(true);
              }}
            />
            <ConfirmDelete
              label={`Delete ${song.title}`}
              description="It disappears for everyone, also from their playlists. This cannot be undone."
              onConfirm={() => deleteSong(song.id)}
              onDone={() => {
                removeFromQueue(song.id);
                toast.success("Song deleted");
                router.refresh();
              }}
            />
          </>
        )}
      />
      <Modal
        title="Edit song"
        description="Everyone sees the new details."
        isOpen={isOpen}
        onChange={setIsOpen}
      >
        <form onSubmit={onSubmit} className="flex flex-col gap-y-4">
          <SongFields values={editing ?? undefined} disabled={isSaving} />
          <Button type="submit" disabled={isSaving}>
            {isSaving ? "Saving…" : "Save"}
          </Button>
        </form>
      </Modal>
    </>
  );
};

export default UploadList;
