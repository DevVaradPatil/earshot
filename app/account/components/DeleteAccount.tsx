"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { deleteAccount } from "@/actions/deleteAccount";
import ConfirmDelete from "@/components/ConfirmDelete";
import { Field } from "@/components/Input";
import { useSupabaseClient } from "@/hooks/useSupabase";

const WORD = "delete";

const DeleteAccount = () => {
  const [typed, setTyped] = useState("");
  const supabase = useSupabaseClient();
  const router = useRouter();

  const leave = async () => {
    // Only this browser: the account behind the session is already gone.
    await supabase.auth.signOut({ scope: "local" });
    toast.success("Your account is deleted");
    router.push("/");
    router.refresh();
  };

  return (
    <>
      <h2 className="mt-10 mb-2 text-xl font-bold">Delete account</h2>
      <p className="mb-4 max-w-xl text-muted">
        Removes your uploads, playlists, likes and messages, and ends any subscription.
      </p>
      <ConfirmDelete
        withText
        label="Delete my account"
        description="Everything in it is gone for good. This cannot be undone."
        disabled={typed.trim().toLowerCase() !== WORD}
        onConfirm={deleteAccount}
        onDone={leave}
      >
        <div className="mb-6">
          <Field
            id="confirm-delete-account"
            label={`Type “${WORD}” to confirm`}
            autoComplete="off"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
        </div>
      </ConfirmDelete>
    </>
  );
};

export default DeleteAccount;
