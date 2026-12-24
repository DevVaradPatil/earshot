import type { Metadata } from "next";

import Room from "./components/Room";

interface RoomPageProps {
  params: Promise<{ id: string }>;
}

const getCode = async (params: RoomPageProps["params"]) =>
  (await params).id.toUpperCase();

export const generateMetadata = async ({
  params,
}: RoomPageProps): Promise<Metadata> => ({
  title: `Room ${await getCode(params)}`,
  description: "Join this room and hear the same song at the same time.",
  robots: { index: false },
});

const RoomPage = async ({ params }: RoomPageProps) => (
  <Room roomCode={await getCode(params)} />
);

export default RoomPage;
