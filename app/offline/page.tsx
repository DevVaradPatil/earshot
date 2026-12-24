import type { Metadata } from "next";

import Page from "@/components/Page";

export const metadata: Metadata = { title: "Offline" };

/**
 * Shown by the service worker when a page cannot be fetched. It is stored
 * ahead of time, so it must not depend on any data.
 */
const OfflinePage = () => (
  <Page title="You are offline">
    <p className="text-muted">Earshot needs a connection to play music.</p>
  </Page>
);

export default OfflinePage;
