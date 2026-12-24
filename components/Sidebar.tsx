"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { IconType } from "react-icons";
import {
  LuCompass,
  LuHeart,
  LuHouse,
  LuListMusic,
  LuPlus,
  LuSearch,
  LuUpload,
  LuUsers,
} from "react-icons/lu";

import Button from "./Button";
import Highlight from "./Highlight";
import IconButton from "./IconButton";
import Logo from "./Logo";
import useAuthModal from "@/hooks/useAuthModel";
import usePlaylistModal from "@/hooks/usePlaylistModal";
import { useUser } from "@/hooks/useUser";
import { Playlist } from "@/types";

export const NAV_ITEMS = [
  { icon: LuHouse, label: "Home", href: "/" },
  { icon: LuSearch, label: "Search", href: "/search" },
  { icon: LuCompass, label: "Explore", href: "/all" },
  { icon: LuUsers, label: "Rooms", href: "/music-room" },
];

export const isActiveRoute = (pathname: string, href: string) =>
  pathname === href || (href === "/music-room" && pathname.startsWith("/room/"));

const SidebarLink: React.FC<{ icon: IconType; label: string; href: string }> = ({
  icon: Icon,
  label,
  href,
}) => {
  const active = isActiveRoute(usePathname(), href);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`group relative flex min-h-11 items-center gap-x-3 rounded-lg px-3 font-medium transition ${
        active ? "text-content" : "text-muted hover:text-content"
      }`}
    >
      {active && <Highlight group="sidebar" className="rounded-lg bg-hover" />}
      <Icon
        size={20}
        className="relative shrink-0 transition group-hover:scale-110"
        aria-hidden="true"
      />
      <span className="relative truncate">{label}</span>
    </Link>
  );
};

/** Desktop navigation. Phones get MobileNav instead. */
const Sidebar: React.FC<{ playlists: Playlist[] }> = ({ playlists }) => {
  const { user, isLoading } = useUser();
  const openAuth = useAuthModal((state) => state.onOpen);
  const openPlaylist = usePlaylistModal((state) => state.onOpen);

  return (
    <aside
      aria-label="Library and navigation"
      className="hidden w-64 shrink-0 flex-col overflow-y-auto p-3 md:flex"
    >
      <Link href="/" className="mb-3 flex min-h-11 w-fit items-center rounded-lg px-3">
        <Logo className="text-2xl" />
      </Link>
      <nav aria-label="Main">
        {NAV_ITEMS.map((item) => (
          <SidebarLink key={item.href} {...item} />
        ))}
      </nav>

      <div className="mt-6 mb-1 flex min-h-11 items-center justify-between pl-3">
        <h2 className="text-sm font-semibold text-muted">Your library</h2>
        {user && (
          <IconButton icon={LuPlus} label="New playlist" onClick={openPlaylist} />
        )}
      </div>
      {user ? (
        <nav aria-label="Your library">
          <SidebarLink icon={LuHeart} label="Liked songs" href="/liked" />
          <SidebarLink icon={LuUpload} label="Your uploads" href="/library" />
          {playlists.map((playlist) => (
            <SidebarLink
              key={playlist.id}
              icon={LuListMusic}
              label={playlist.name}
              href={`/playlist/${playlist.id}`}
            />
          ))}
        </nav>
      ) : (
        !isLoading && (
          <div className="px-3">
            <p className="mb-4 text-sm text-muted">
              Log in to like songs, make playlists and join rooms.
            </p>
            <Button variant="secondary" onClick={openAuth} className="bg-hover">
              Log in
            </Button>
          </div>
        )
      )}
    </aside>
  );
};

export default Sidebar;
