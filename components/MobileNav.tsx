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
      className="flex shrink-0 border-t border-line bg-canvas pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {NAV_ITEMS.map(({ icon: Icon, label, href }) => {
        const active = isActiveRoute(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-y-1 text-xs -outline-offset-2 ${
              active ? "font-semibold text-content" : "text-muted"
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
