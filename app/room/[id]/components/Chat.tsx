"use client";
import { useEffect, useRef, useState } from "react";
import IconButton from "@/components/IconButton";
import Input from "@/components/Input";
import toast from "react-hot-toast";
import { LuSend } from "react-icons/lu";
import { useUser } from "@/hooks/useUser";
import { MAX_CHAT_LENGTH, type ChatMessage } from "@/hooks/useRoomChannel";

interface ChatProps {
  messages: ChatMessage[];
  sendChat: (content: string) => Promise<boolean>;
}

/** Only shows the chat. Loading and sending live in hooks/useRoomChannel.ts. */
const Chat: React.FC<ChatProps> = ({ messages, sendChat }) => {
  const { user } = useUser();
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    // Only the list scrolls. scrollIntoView would move the whole page.
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages]);

  const handleSend = async () => {
    const trimmed = message.trim();
    if (!trimmed || sending) return;
    setSending(true);
    const ok = await sendChat(trimmed);
    if (ok) setMessage("");
    else toast.error("Not sent. Please wait a moment and try again.");
    setSending(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      <ul
        ref={listRef}
        className="flex min-h-0 flex-1 flex-col gap-y-2 overflow-y-auto py-2"
        aria-live="polite"
        aria-label="Room chat messages"
      >
        {messages.length === 0 && (
          <li className="m-auto text-muted">
            No messages yet. Say something. Messages disappear after a day.
          </li>
        )}
        {messages.map((msg) => {
          const isMine = msg.user_id === user?.id;
          return (
            <li
              key={msg.id}
              className={`max-w-[85%] animate-arrive rounded-2xl px-4 py-2 wrap-anywhere ${
                isMine
                  ? "origin-bottom-right self-end bg-primary text-on-primary"
                  : "origin-bottom-left self-start bg-raised"
              }`}
            >
              <span className="block text-xs font-semibold">
                {isMine ? "You" : (msg.full_name?.split(" ")[0] ?? "Listener")}
              </span>
              {msg.content}
            </li>
          );
        })}
      </ul>
      <div className="flex shrink-0 gap-x-2 p-1">
        <label htmlFor="room-chat-input" className="sr-only">
          Type a message
        </label>
        <Input
          id="room-chat-input"
          type="text"
          value={message}
          maxLength={MAX_CHAT_LENGTH}
          disabled={sending}
          autoComplete="off"
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Say something"
        />
        <IconButton
          icon={LuSend}
          label="Send message"
          onClick={handleSend}
          disabled={sending || message.trim().length === 0}
          className="bg-primary text-on-primary hover:text-on-primary"
        />
      </div>
    </>
  );
};

export default Chat;
