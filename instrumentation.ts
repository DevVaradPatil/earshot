import type { Instrumentation } from "next";
import { after } from "next/server";

import { sendAlert } from "@/libs/alerts";
import { setReporter } from "@/libs/logger";

const textOf = (error: unknown) =>
  error && typeof error === "object" && "message" in error ? `: ${error.message}` : "";

/** Runs once when the server starts. */
export const register = () =>
  setReporter((level, message, { scope }, error) => {
    if (level !== "error") return;
    const send = () => sendAlert(scope, message + textOf(error));
    try {
      // Vercel may stop the server as soon as it has answered.
      after(send);
    } catch {
      // Not inside a request.
      void send();
    }
  });

/** Errors nothing caught. Next has already logged them. */
export const onRequestError: Instrumentation.onRequestError = (error, request) =>
  sendAlert(request.path.split("?")[0], `uncaught error${textOf(error)}`);
