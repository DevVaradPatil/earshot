import type { MetadataRoute } from "next";

import { getURL } from "@/libs/helpers";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", disallow: "/api/" },
    sitemap: `${getURL()}sitemap.xml`,
  };
}
