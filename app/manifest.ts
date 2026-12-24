import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Earshot",
    short_name: "Earshot",
    description: "Listen to music together",
    start_url: "/",
    display: "standalone",
    background_color: "#f6fafe",
    theme_color: "#dfebf7",
    categories: ["music", "entertainment"],
    icons: [
      { src: "/images/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/images/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/images/icon-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
