import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata, Viewport } from "next";
import { Anybody, Onest } from "next/font/google";
import { preconnect } from "react-dom";

import "./globals.css";
import getActiveProductsWithPrices from "@/actions/getActiveProductsWithPrices";
import getPlaylists from "@/actions/getPlaylists";
import MobileNav from "@/components/MobileNav";
import PageTransitions from "@/components/PageTransitions";
import Player from "@/components/Player";
import ServiceWorkerRegistrar from "@/components/ServiceWorkerRegistrar";
import Sidebar from "@/components/Sidebar";
import TopBar from "@/components/TopBar";
import { LikedSongsProvider } from "@/hooks/useLikedSongs";
import { getURL } from "@/libs/helpers";
import ModalProvider from "@/providers/ModalProvider";
import MotionProvider from "@/providers/MotionProvider";
import SupabaseProvider from "@/providers/SupabaseProvider";
import ToasterProvider from "@/providers/ToasterProvider";
import UserProvider from "@/providers/UserProvider";

const body = Onest({ subsets: ["latin"], variable: "--font-body" });
const heading = Anybody({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-heading",
});

const description =
  "Listen to music together. Start a room, share the code, and everyone hears the same song at the same time.";

export const metadata: Metadata = {
  metadataBase: new URL(getURL()),
  title: { default: "Earshot: listen together", template: "%s | Earshot" },
  description,
  applicationName: "Earshot",
  manifest: "/manifest.webmanifest",
  // Pages supply their own title and description, also for link previews.
  openGraph: { siteName: "Earshot", type: "website" },
  alternates: { canonical: "./" },
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Earshot" },
};

export const viewport: Viewport = {
  // The two --canvas colours, so the browser's own bars match the page.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#dfebf7" },
    { media: "(prefers-color-scheme: dark)", color: "#0a1024" },
  ],
  width: "device-width",
  initialScale: 1,
  // The player sits at the bottom edge, so it needs the safe area on notched
  // phones when installed to the home screen.
  viewportFit: "cover",
};

// The sidebar shows the visitor's own playlists, so this is never shared.
export const revalidate = 0;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Songs stream from here, so have the connection open before the first play.
  preconnect(process.env.NEXT_PUBLIC_MEDIA_URL!);

  const [playlists, products] = await Promise.all([
    getPlaylists(),
    getActiveProductsWithPrices(),
  ]);

  return (
    <html lang="en" className={`${body.variable} ${heading.variable}`}>
      <body className="font-sans antialiased">
        <ToasterProvider />
        <SupabaseProvider>
          <UserProvider>
            <LikedSongsProvider>
              <MotionProvider>
                <PageTransitions />
                <ModalProvider products={products} />
                <a
                  href="#main-content"
                  className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-primary focus:px-5 focus:py-3 focus:font-semibold focus:text-on-primary"
                >
                  Skip to content
                </a>
                <div className="flex h-dvh flex-col">
                  <div className="flex min-h-0 flex-1">
                    <Sidebar playlists={playlists} />
                    <div className="flex min-w-0 flex-1 flex-col bg-surface md:rounded-tl-2xl">
                      <TopBar />
                      <main
                        id="main-content"
                        tabIndex={-1}
                        className="min-h-0 flex-1 overflow-y-auto outline-none"
                      >
                        {children}
                      </main>
                    </div>
                  </div>
                  <Player />
                  <MobileNav />
                </div>
              </MotionProvider>
            </LikedSongsProvider>
          </UserProvider>
        </SupabaseProvider>
        <ServiceWorkerRegistrar />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
