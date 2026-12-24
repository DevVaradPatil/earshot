"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { LuChevronLeft, LuChevronRight, LuUser } from "react-icons/lu";

import Button from "./Button";
import IconButton from "./IconButton";
import Logo from "./Logo";
import useAuthModal from "@/hooks/useAuthModel";
import usePlayer from "@/hooks/usePlayer";
import usePlaylistModal from "@/hooks/usePlaylistModal";
import { useSupabaseClient } from "@/hooks/useSupabase";
import useUpload from "@/hooks/useUpload";
import { useUser } from "@/hooks/useUser";

const MENU_ID = "account-menu";
const MENU_ITEM =
  "flex min-h-11 w-full items-center rounded-lg px-3 text-left hover:bg-raised";

/** A native popover: it closes itself on Escape and on a click outside. */
const AccountMenu: React.FC<{ avatarUrl?: string }> = ({ avatarUrl }) => {
  const router = useRouter();
  const supabase = useSupabaseClient();
  const resetPlayer = usePlayer((state) => state.reset);
  const openPlaylist = usePlaylistModal((state) => state.onOpen);
  const upload = useUpload();

  const close = () => document.getElementById(MENU_ID)?.hidePopover();
  const pick = (action: () => void) => () => {
    close();
    action();
  };

  const logOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) return toast.error(error.message);
    resetPlayer();
    router.refresh();
    toast.success("Logged out");
  };

  return (
    <>
      <button
        type="button"
        popoverTarget={MENU_ID}
        aria-label="Your account"
        className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full bg-raised"
      >
        {avatarUrl ? (
          <Image src={avatarUrl} alt="" width={44} height={44} />
        ) : (
          <LuUser size={22} aria-hidden="true" />
        )}
      </button>
      <div
        id={MENU_ID}
        popover="auto"
        className="fixed inset-auto top-16 right-4 m-0 w-56 rounded-xl border border-line bg-surface p-2 text-content shadow-xl"
      >
        <Link href="/liked" onClick={close} className={MENU_ITEM}>
          Liked songs
        </Link>
        <Link href="/library" onClick={close} className={MENU_ITEM}>
          Your uploads
        </Link>
        <button type="button" onClick={pick(openPlaylist)} className={MENU_ITEM}>
          New playlist
        </button>
        <button type="button" onClick={pick(upload)} className={MENU_ITEM}>
          Upload a song
        </button>
        <hr className="my-2 border-line" />
        <Link href="/account" onClick={close} className={MENU_ITEM}>
          Account
        </Link>
        <button type="button" onClick={pick(logOut)} className={MENU_ITEM}>
          Log out
        </button>
      </div>
    </>
  );
};

const TopBar = () => {
  const router = useRouter();
  const { user, isLoading } = useUser();
  const openAuth = useAuthModal((state) => state.onOpen);

  return (
    <header className="flex h-16 shrink-0 items-center justify-between px-4 md:px-6">
      <Link href="/" className="flex min-h-11 items-center rounded-lg md:hidden">
        <Logo className="text-2xl" />
      </Link>
      <div className="hidden md:flex">
        <IconButton icon={LuChevronLeft} label="Go back" onClick={router.back} />
        <IconButton icon={LuChevronRight} label="Go forward" onClick={router.forward} />
      </div>
      {user ? (
        <AccountMenu avatarUrl={user.user_metadata.avatar_url} />
      ) : (
        !isLoading && <Button onClick={openAuth}>Log in</Button>
      )}
    </header>
  );
};

export default TopBar;
