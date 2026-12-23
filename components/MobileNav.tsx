"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { NAV_ITEMS, isActiveRoute } from "./Sidebar";

/** The sidebar's links, for screens too small to show it. */
const MobileNav = () => {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="flex shrink-0 border-t border-surface-raised bg-canvas pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {NAV_ITEMS.map(({ icon: Icon, label, href }) => {
        const active = isActiveRoute(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex flex-1 flex-col items-center gap-y-1 py-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent ${
              active ? "text-white" : "text-content-subtle"
            }`}
          >
            <Icon size={22} aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
};

export default MobileNav;
