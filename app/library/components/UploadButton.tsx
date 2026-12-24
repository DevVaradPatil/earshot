"use client";

import { LuUpload } from "react-icons/lu";

import Button from "@/components/Button";
import useUpload from "@/hooks/useUpload";

const UploadButton = () => (
  <Button variant="secondary" onClick={useUpload()}>
    <LuUpload size={18} aria-hidden="true" />
    Upload a song
  </Button>
);

export default UploadButton;
