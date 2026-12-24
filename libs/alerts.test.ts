// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { onRequestError, register } from "@/instrumentation";
import { logger, setReporter } from "./logger";

const fetchMock = vi.fn();
const sent = () =>
  fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body).content as string);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", fetchMock.mockReset().mockResolvedValue(new Response()));
  vi.stubEnv("ALERT_WEBHOOK_URL", "https://alerts.test/hook");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  register();
});
afterEach(() => {
  setReporter(null);
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("sends errors, but no warnings, and nothing without an address", () => {
  logger.warn("Meh", { scope: "test" });
  logger.error("Checkout failed", { scope: "stripe" }, new Error("no such price"));
  vi.stubEnv("ALERT_WEBHOOK_URL", "");
  logger.error("Silent", { scope: "test" });
  expect(sent()).toEqual(["Earshot, stripe: Checkout failed: no such price"]);
});

it("reports the same problem again only after a while", () => {
  const fail = () => logger.error("Database down", { scope: "health" });
  fail();
  fail();
  expect(sent()).toHaveLength(1);
  vi.advanceTimersByTime(11 * 60 * 1000);
  fail();
  expect(sent()).toHaveLength(2);
});

it("leaves the query out of uncaught errors and survives a failing webhook", async () => {
  fetchMock.mockRejectedValue(new Error("offline"));
  await onRequestError(
    new Error("boom"),
    { path: "/search?title=private", method: "GET", headers: {} },
    {} as Parameters<typeof onRequestError>[2]
  );
  expect(sent()).toEqual(["Earshot, /search: uncaught error: boom"]);
});
