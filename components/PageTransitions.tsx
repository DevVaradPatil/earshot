"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Turns on the page entrance (`.page-in`) from the first navigation onwards.
 * The very first page shows at once: fading it in would only make it slower.
 */
const PageTransitions = () => {
  const pathname = usePathname();
  const first = useRef(pathname);
  useEffect(() => {
    if (pathname !== first.current) document.documentElement.dataset.navigated = "";
  }, [pathname]);
  return null;
};

export default PageTransitions;
