"use client";

import { useEffect } from "react";

import Button from "@/components/Button";
import { logger } from "@/libs/logger";

interface RouteErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/** What every route shows when it fails. */
const RouteError: React.FC<RouteErrorProps> = ({ error, reset }) => {
  useEffect(() => {
    logger.error(error.message, { scope: "route-error", digest: error.digest }, error);
  }, [error]);

  return (
    <div className="flex h-full flex-col items-center justify-center gap-y-4 p-6 text-center">
      <p className="text-muted">This page could not be loaded.</p>
      <Button onClick={reset}>Try again</Button>
    </div>
  );
};

export default RouteError;
