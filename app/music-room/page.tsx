import type { Metadata } from "next";

import Page from "@/components/Page";
import RoomForm from "@/components/RoomForm";

export const metadata: Metadata = { title: "Rooms" };

const Rooms = () => (
  <Page
    title="Listen together"
    description="Start a room and share its code, or enter a code somebody sent you."
  >
    <RoomForm />
  </Page>
);

export default Rooms;
