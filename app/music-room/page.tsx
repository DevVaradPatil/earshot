import type { Metadata } from "next";

import Page from "@/components/Page";
import RoomForm from "@/components/RoomForm";

export const metadata: Metadata = {
  title: "Rooms",
  description: "Start a room, share its code, and hear the same song at the same time.",
};

const Rooms = () => (
  <Page
    title="Listen together"
    description="Start a room and share its code, or enter a code somebody sent you."
  >
    <RoomForm />
  </Page>
);

export default Rooms;
