import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import useAuthModal from "@/hooks/useAuthModel";

let onEvent: (event: string) => void = () => {};
let session: object | null = null;
const auth = {
  onAuthStateChange: vi.fn((callback: (event: string) => void) => {
    onEvent = callback;
    return { data: { subscription: { unsubscribe: vi.fn() } } };
  }),
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  signInWithOtp: vi.fn(),
  signInWithOAuth: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
  getSession: vi.fn(async () => ({ data: { session } })),
};
const supabaseClient = { auth };
const refresh = vi.fn();
const router = { refresh };

vi.mock("@/hooks/useSupabase", () => ({
  useSessionContext: () => ({ supabaseClient, session }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const AuthModal = (await import("./AuthModal")).default;

const press = (name: string) => userEvent.click(screen.getByRole("button", { name }));
const fill = (label: string, text: string) =>
  userEvent.type(screen.getByLabelText(label), text);

beforeEach(() => {
  vi.clearAllMocks();
  session = null;
  for (const [name, method] of Object.entries(auth)) {
    if (name !== "onAuthStateChange" && name !== "getSession")
      method.mockResolvedValue({ error: null } as never);
  }
  useAuthModal.setState({ isOpen: true });
});

describe("AuthModal", () => {
  it("logs in, and says why when it cannot", async () => {
    auth.signInWithPassword.mockResolvedValueOnce({
      error: { message: "Invalid login credentials" },
    });
    render(<AuthModal />);
    await fill("Email", "a@example.com");
    await fill("Password", "test-only");
    await press("Log in");

    expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: "a@example.com",
      password: "test-only",
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Invalid login credentials");
  });

  it("closes once there is a session", () => {
    session = {};
    render(<AuthModal />);
    expect(useAuthModal.getState().isOpen).toBe(false);
    expect(refresh).toHaveBeenCalled();
  });

  it("signs up and points to the confirmation email", async () => {
    render(<AuthModal />);
    await press("Create an account");
    await fill("Email", "a@example.com");
    await fill("Password", "test-only-1");
    await press("Sign up");
    expect(auth.signUp).toHaveBeenCalledOnce();
    expect(screen.getByRole("status")).toHaveTextContent("Check a@example.com");
  });

  it("offers Google, GitHub and an emailed link", async () => {
    render(<AuthModal />);
    await press("Google");
    await press("GitHub");
    expect(auth.signInWithOAuth.mock.calls.map(([call]) => call.provider)).toEqual([
      "google",
      "github",
    ]);

    await press("Email me a login link instead");
    expect(auth.signInWithOtp).not.toHaveBeenCalled();
    await fill("Email", "a@example.com");
    await press("Email me a login link instead");
    expect(auth.signInWithOtp).toHaveBeenCalledOnce();
  });

  it.each([
    ["/?code=lost", "That login did not finish"],
    ["/all?genre=Jazz&error=access_denied&error_description=Denied", "Denied"],
    ["/#error=access_denied&error_description=Link+expired", "Link expired"],
  ])("explains a login that came back without a session: %s", async (path, message) => {
    useAuthModal.setState({ isOpen: false });
    window.history.replaceState(null, "", path);
    render(<AuthModal />);
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(window.location.href).not.toMatch(/code|error/);
    expect(window.location.search).toBe(path.includes("genre") ? "?genre=Jazz" : "");
  });

  it("asks for a new password after a reset link, although it logs in", async () => {
    useAuthModal.setState({ isOpen: false });
    const { rerender } = render(<AuthModal />);
    act(() => onEvent("PASSWORD_RECOVERY"));
    session = {};
    rerender(<AuthModal />);

    await fill("Password", "test-only-2");
    await press("Save password");
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "test-only-2" });
    expect(useAuthModal.getState().isOpen).toBe(false);
  });
});
