"use client";
import { useState } from "react";
import useAuthModal from "@/hooks/useAuthModel";
import { useUser } from "@/hooks/useUser";
import { useRouter } from "next/navigation";
import { IoIosRocket } from "react-icons/io";
import { FaDice } from "react-icons/fa6";

const MusicRoom = () => {
  const [roomCode, setRoomCode] = useState("");
  const router = useRouter();
  const { user } = useUser();
  const authModal = useAuthModal();

  const handleJoinRoom = () => {
    if (roomCode.trim().length === 6) {
      router.push(`/room/${roomCode}`);
    }
  };

  const onClick = () => {
    if (user) {
      handleJoinRoom();
    } else {
      authModal.onOpen();
    }
  };

  const generateRoomCode = () => {
    // The code is what lets people in, so it must not be guessable. No I, O,
    // 0 or 1: 32 symbols divide 256 evenly, and none look alike.
    const symbols = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    setRoomCode(Array.from(bytes, (byte) => symbols[byte % 32]).join(""));
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      onClick();
    }
  };

  return (
    <div className="flex flex-col bg-surface items-center justify-center h-full rounded-lg p-6">
      <div className="flex flex-col justify-center items-center w-full max-w-2xl">
        <h1 className="text-3xl font-extrabold text-white mb-6">Enter Room Code</h1>
        <input
          type="text"
          value={roomCode}
          onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
          onKeyPress={handleKeyPress}
          placeholder="Eg. FQPOS7"
          maxLength={6}
          className="p-3 border border-gray-300 rounded mb-4 w-full max-w-md text-gray-100"
        />
        <div className="flex flex-col gap-4">
          <button
            onClick={onClick}
            className="bg-accent justify-center text-white text-lg px-6 py-3 rounded-full hover:bg-accent-hover transition flex items-center gap-2"
          >
            Join Room
            <IoIosRocket fontSize={22} />
          </button>
          <button
            onClick={generateRoomCode}
            className="bg-blue-500 justify-center text-white text-lg px-6 py-3 rounded-full hover:bg-blue-600 transition flex items-center gap-2"
          >
            Generate Code
            <FaDice fontSize={22} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default MusicRoom;
