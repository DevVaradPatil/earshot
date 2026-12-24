"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { LuTrash2 } from "react-icons/lu";

import Button from "./Button";
import IconButton from "./IconButton";
import Modal from "./Modal";
import type { ActionError } from "@/actions/mutations";

interface ConfirmDeleteProps {
  /** What the button and the question say, such as "Delete playlist". */
  label: string;
  /** What will be gone. */
  description: string;
  onConfirm: () => Promise<object | ActionError>;
  /** Called once it is deleted. */
  onDone: () => void;
  /** Show the words, not only the bin. */
  withText?: boolean;
  /** Anything else to ask for before the button works. */
  children?: React.ReactNode;
  disabled?: boolean;
}

/** A delete button that asks first. */
const ConfirmDelete: React.FC<ConfirmDeleteProps> = ({
  label,
  description,
  onConfirm,
  onDone,
  withText,
  children,
  disabled,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const confirm = async () => {
    setIsBusy(true);
    try {
      const result = await onConfirm();
      if ("error" in result) {
        toast.error(result.error as string);
        return;
      }
      setIsOpen(false);
      onDone();
    } catch {
      toast.error("Could not delete it. Check your connection.");
    } finally {
      setIsBusy(false);
    }
  };

  const open = () => setIsOpen(true);
  return (
    <>
      {withText ? (
        <Button variant="secondary" onClick={open} className="text-danger">
          {label}
        </Button>
      ) : (
        <IconButton icon={LuTrash2} label={label} size={18} onClick={open} />
      )}
      <Modal
        title={`${label}?`}
        description={description}
        isOpen={isOpen}
        onChange={setIsOpen}
      >
        {children}
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setIsOpen(false)}>
            Cancel
          </Button>
          <Button
            onClick={confirm}
            disabled={isBusy || disabled}
            className="bg-danger text-surface"
          >
            {isBusy ? "Deleting…" : "Delete"}
          </Button>
        </div>
      </Modal>
    </>
  );
};

export default ConfirmDelete;
