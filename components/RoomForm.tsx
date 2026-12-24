"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import Button from "./Button";
import Input from "./Input";
import { createRoomCode, parseRoomCode } from "@/libs/roomCode";

/** Start a room or join one. The room itself asks for a login if needed. */
const RoomForm = () => {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [isInvalid, setIsInvalid] = useState(false);

  const join = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = parseRoomCode(code);
    setIsInvalid(!parsed);
    if (parsed) router.push(`/room/${parsed}`);
  };

  return (
    <div>
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => router.push(`/room/${createRoomCode()}`)}>
          Start a room
        </Button>
        <form onSubmit={join} className="flex gap-2">
          <label htmlFor="room-code" className="sr-only">
            Room code
          </label>
          <Input
            id="room-code"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="Room code"
            maxLength={12}
            autoComplete="off"
            autoCapitalize="characters"
            aria-invalid={isInvalid}
            aria-describedby={isInvalid ? "room-code-problem" : undefined}
            className="w-36 rounded-full bg-surface uppercase placeholder:normal-case"
          />
          <Button type="submit" variant="secondary">
            Join
          </Button>
        </form>
      </div>
      {isInvalid && (
        <p id="room-code-problem" role="alert" className="mt-2 text-sm text-danger">
          A room code is 6 letters and numbers, like K7QX2M.
        </p>
      )}
    </div>
  );
};

export default RoomForm;
