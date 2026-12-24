"use client";

import { LuShare2 } from "react-icons/lu";

import Button from "./Button";
import { shareLink } from "@/libs/share";

const ShareButton: React.FC<{ title: string; path: string; children?: string }> = ({
  title,
  path,
  children = "Share",
}) => (
  <Button variant="secondary" onClick={() => shareLink(title, path)}>
    <LuShare2 size={18} aria-hidden="true" />
    {children}
  </Button>
);

export default ShareButton;
