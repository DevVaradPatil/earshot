"use client";

import { Toaster } from "react-hot-toast";

const ToasterProvider = () => {
  return (
    <Toaster
      toastOptions={{
        style: {
          background: "var(--primary)",
          color: "var(--on-primary)",
        },
      }}
    />
  );
};

export default ToasterProvider;
