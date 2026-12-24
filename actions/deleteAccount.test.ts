// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";

const log: string[] = [];
let user: { id: string } | null;
let customer: { stripe_customer_id: string } | null;
const cancel = vi.fn(async (id: string) => void log.push(`cancel ${id}`));
const deleteUser = vi.fn(async (id: string) => {
  log.push(`delete ${id}`);
  return { error: null as Error | null };
});
const remove = vi.fn(async (paths: string[]) => {
  log.push(`remove ${paths}`);
  return { error: null };
});

vi.mock("next/cache", () => ({ updateTag: vi.fn() }));
vi.mock("@/libs/logger", () => ({ logger: { error: vi.fn() } }));
vi.mock("@/libs/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user } }) } }),
}));
vi.mock("@/libs/stripe", () => ({
  stripe: {
    subscriptions: { list: async () => ({ data: [{ id: "sub_1" }] }), cancel },
  },
}));
vi.mock("@/libs/supabaseAdmin", () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: customer, error: null }) }),
      }),
    }),
    storage: {
      from: () => ({
        list: async () => ({ data: [{ name: "a" }], error: null }),
        remove,
      }),
    },
    auth: { admin: { deleteUser } },
  },
}));

const { deleteAccount } = await import("./deleteAccount");

beforeEach(() => {
  log.length = 0;
  vi.clearAllMocks();
  user = { id: "me" };
  customer = { stripe_customer_id: "cus_1" };
});

it("ends the subscription first, then deletes the account and its files", async () => {
  expect(await deleteAccount()).toEqual({ deleted: true });
  expect(log).toEqual(["cancel sub_1", "delete me", "remove me/a", "remove me/a"]);
});

it("keeps the account when the subscription could not be ended", async () => {
  cancel.mockRejectedValueOnce(new Error("Stripe is down"));
  expect(await deleteAccount()).toHaveProperty("error");
  expect(deleteUser).not.toHaveBeenCalled();
  expect(remove).not.toHaveBeenCalled();
});

it("keeps the files when the account could not be deleted", async () => {
  deleteUser.mockResolvedValueOnce({ error: new Error("no") });
  expect(await deleteAccount()).toHaveProperty("error");
  expect(remove).not.toHaveBeenCalled();
});

it("does nothing for somebody who is not signed in, and copes without Stripe", async () => {
  user = null;
  expect(await deleteAccount()).toHaveProperty("error");
  expect(log).toEqual([]);

  user = { id: "me" };
  customer = null;
  expect(await deleteAccount()).toEqual({ deleted: true });
  expect(cancel).not.toHaveBeenCalled();
});
