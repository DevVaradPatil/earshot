"use client";

import Button from "./Button";
import useAuthModal from "@/hooks/useAuthModel";
import { useUser } from "@/hooks/useUser";

/** Shows its content to signed-in visitors, and a way to log in to others. */
const SignedIn: React.FC<{ prompt?: string; children: React.ReactNode }> = ({
  prompt = "Log in to see this page.",
  children,
}) => {
  const { user, isLoading } = useUser();
  const openAuth = useAuthModal((state) => state.onOpen);

  if (user) return children;
  if (isLoading) return null;
  return (
    <>
      <p className="mb-4 text-muted">{prompt}</p>
      <Button onClick={openAuth}>Log in</Button>
    </>
  );
};

export default SignedIn;
