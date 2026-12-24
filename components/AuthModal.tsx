"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaGithub } from "react-icons/fa6";
import { FcGoogle } from "react-icons/fc";

import Button from "./Button";
import { Field } from "./Input";
import Modal from "./Modal";
import useAuthModal from "@/hooks/useAuthModel";
import { useSessionContext } from "@/hooks/useSupabase";

type Mode = "log-in" | "sign-up" | "reset" | "new-password";

const COPY: Record<Mode, { title: string; description: string; submit: string }> = {
  "log-in": {
    title: "Log in",
    description: "Like songs, make playlists and join rooms.",
    submit: "Log in",
  },
  "sign-up": {
    title: "Create an account",
    description: "It is free. We send you an email to confirm it is you.",
    submit: "Sign up",
  },
  reset: {
    title: "Reset your password",
    description: "We email you a link to choose a new one.",
    submit: "Send the link",
  },
  "new-password": {
    title: "Choose a new password",
    description: "Use at least 8 characters.",
    submit: "Save password",
  },
};

const LINK = "min-h-11 font-medium text-active underline";

const AuthModal = () => {
  const { supabaseClient, session } = useSessionContext();
  const router = useRouter();
  const { onOpen, onClose, isOpen } = useAuthModal();
  const [mode, setMode] = useState<Mode>("log-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [sent, setSent] = useState("");

  // Opened from the link in a password reset email.
  useEffect(() => {
    const { data } = supabaseClient.auth.onAuthStateChange((event) => {
      if (event !== "PASSWORD_RECOVERY") return;
      setMode("new-password");
      onOpen();
    });
    return () => data.subscription.unsubscribe();
  }, [supabaseClient, onOpen]);

  // Google, GitHub and email links come back with a code or an error in the
  // address. If that did not end in a session, say so instead of nothing.
  useEffect(() => {
    const url = new URL(window.location.href);
    const reason =
      url.searchParams.get("error_description") ??
      new URLSearchParams(url.hash.slice(1)).get("error_description");
    if (!reason && !url.searchParams.has("code")) return;

    supabaseClient.auth.getSession().then(({ data }) => {
      for (const name of ["code", "error", "error_code", "error_description"]) {
        url.searchParams.delete(name);
      }
      window.history.replaceState(null, "", url.pathname + url.search);
      if (data.session) return;
      setProblem(reason ?? "That login did not finish. Please try again here.");
      onOpen();
    });
  }, [supabaseClient, onOpen]);

  // Logging in closes the form, wherever it happened. A reset link also logs
  // in, but there the password still has to be chosen.
  useEffect(() => {
    if (!session || mode === "new-password") return;
    router.refresh();
    onClose();
  }, [session, mode, router, onClose]);

  const switchTo = (next: Mode) => {
    setMode(next);
    setProblem("");
    setSent("");
    setPassword("");
  };

  const onChange = (open: boolean) => {
    if (open) return;
    onClose();
    switchTo("log-in");
  };

  /** Runs one request to the login service and shows what went wrong. */
  const attempt = async (
    request: () => Promise<{ error: { message: string } | null }>
  ) => {
    setIsBusy(true);
    setProblem("");
    setSent("");
    try {
      const { error } = await request();
      if (error) setProblem(error.message);
      return !error;
    } catch {
      setProblem("Could not reach the login service. Check your connection.");
      return false;
    } finally {
      setIsBusy(false);
    }
  };

  const { auth } = supabaseClient;
  // Back to the same page, so an invitation to a room survives logging in.
  const redirectTo =
    typeof window === "undefined" ? "" : window.location.href.split("#")[0];

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (mode === "log-in") {
      await attempt(() => auth.signInWithPassword({ email, password }));
    } else if (mode === "sign-up") {
      const ok = await attempt(() =>
        auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } })
      );
      // The service does not say whether the address already has an account.
      if (ok) {
        setSent(
          `Check ${email} for a link to finish signing up. Nothing there? You may already have an account.`
        );
      }
    } else if (mode === "reset") {
      const ok = await attempt(() => auth.resetPasswordForEmail(email, { redirectTo }));
      if (ok) setSent(`If ${email} has an account, a reset link is on its way.`);
    } else if (await attempt(() => auth.updateUser({ password }))) {
      toast.success("Password saved");
      onChange(false);
    }
  };

  const sendLoginLink = async () => {
    if (!email) return setProblem("Enter your email first.");
    const ok = await attempt(() =>
      auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } })
    );
    if (ok) setSent(`Check ${email} for a link that logs you in.`);
  };

  const withProvider = (provider: "github" | "google") => () =>
    attempt(() => auth.signInWithOAuth({ provider, options: { redirectTo } }));

  const { title, description, submit } = COPY[mode];
  const isEntry = mode === "log-in" || mode === "sign-up";

  return (
    <Modal title={title} description={description} isOpen={isOpen} onChange={onChange}>
      {isEntry && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="secondary"
              disabled={isBusy}
              onClick={withProvider("google")}
            >
              <FcGoogle size={20} aria-hidden="true" />
              Google
            </Button>
            <Button
              variant="secondary"
              disabled={isBusy}
              onClick={withProvider("github")}
            >
              <FaGithub size={20} aria-hidden="true" />
              GitHub
            </Button>
          </div>
          <p className="my-4 text-center text-sm text-muted">or use your email</p>
        </>
      )}

      <form onSubmit={onSubmit} className="flex flex-col gap-y-4">
        {mode !== "new-password" && (
          <Field
            id="auth-email"
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        )}
        {mode !== "reset" && (
          <Field
            id="auth-password"
            label="Password"
            type="password"
            autoComplete={mode === "log-in" ? "current-password" : "new-password"}
            minLength={mode === "log-in" ? undefined : 8}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        )}
        {problem && (
          <p role="alert" className="text-sm text-danger">
            {problem}
          </p>
        )}
        {sent && (
          <p role="status" className="rounded-lg bg-raised p-3 text-sm">
            {sent}
          </p>
        )}
        <Button type="submit" disabled={isBusy}>
          {isBusy ? "One moment…" : submit}
        </Button>
      </form>

      {mode === "log-in" && (
        <div className="mt-3 flex flex-col items-center text-sm">
          <button
            type="button"
            className={LINK}
            disabled={isBusy}
            onClick={sendLoginLink}
          >
            Email me a login link instead
          </button>
          <button type="button" className={LINK} onClick={() => switchTo("reset")}>
            Forgot your password?
          </button>
          <button type="button" className={LINK} onClick={() => switchTo("sign-up")}>
            Create an account
          </button>
        </div>
      )}
      {(mode === "sign-up" || mode === "reset") && (
        <p className="mt-3 text-center text-sm">
          <button type="button" className={LINK} onClick={() => switchTo("log-in")}>
            Back to log in
          </button>
        </p>
      )}
    </Modal>
  );
};

export default AuthModal;
