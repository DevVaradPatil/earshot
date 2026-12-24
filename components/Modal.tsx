import * as Dialog from "@radix-ui/react-dialog";
import { LuX } from "react-icons/lu";

import IconButton from "./IconButton";

interface ModalProps {
  isOpen: boolean;
  onChange: (open: boolean) => void;
  title: string;
  description: string;
  children: React.ReactNode;
}

const Modal: React.FC<ModalProps> = ({
  isOpen,
  onChange,
  title,
  description,
  children,
}) => (
  <Dialog.Root open={isOpen} onOpenChange={onChange}>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-60 animate-fade bg-black/50 [animation-duration:0.2s] data-[state=closed]:animate-[fade-out_0.2s_ease-out_forwards]" />
      <Dialog.Content className="fixed inset-x-0 bottom-0 z-60 max-h-[90dvh] overflow-y-auto rounded-t-2xl bg-surface p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-content shadow-xl outline-none data-[state=closed]:animate-[sheet-down_0.2s_ease-in_forwards] data-[state=open]:animate-sheet-up md:inset-auto md:top-1/2 md:left-1/2 md:w-[26rem] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-2xl md:data-[state=closed]:animate-[fade-out_0.15s_ease-out_forwards] md:data-[state=open]:animate-arrive">
        <Dialog.Title className="pr-10 text-xl font-bold">{title}</Dialog.Title>
        <Dialog.Description className="mt-1 mb-5 text-sm text-muted">
          {description}
        </Dialog.Description>
        {children}
        <Dialog.Close asChild>
          <IconButton icon={LuX} label="Close" className="absolute top-3 right-3" />
        </Dialog.Close>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
);

export default Modal;
