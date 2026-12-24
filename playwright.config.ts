import { defineConfig, devices } from "@playwright/test";

const PORT = 4100;
const origin = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "e2e",
  timeout: 20_000,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: { baseURL: origin, trace: "retain-on-failure", actionTimeout: 5_000 },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    // Builds the real app, but pointed at the pretend backend. Afterwards, run
    // `npm run build` again before using `npm start` for anything else.
    command: "npm run build && node e2e/backend.mjs",
    url: origin,
    timeout: 240_000,
    reuseExistingServer: !process.env.CI,
    env: {
      E2E_PORT: String(PORT),
      NEXT_PUBLIC_SITE_URL: origin,
      NEXT_PUBLIC_SUPABASE_URL: origin,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "pretend",
      NEXT_PUBLIC_MEDIA_URL: `${origin}/media`,
      NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: "pk_test_pretend",
      SUPABASE_SERVICE_ROLE_KEY: "pretend",
      STRIPE_SECRET_KEY: "sk_test_pretend",
      STRIPE_WEBHOOK_SECRET: "whsec_pretend",
      ALERT_WEBHOOK_URL: "",
    },
  },
});
