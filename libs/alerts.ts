/** The same problem is reported once in this time, not once per visitor. */
const QUIET_MS = 10 * 60 * 1000;

// ponytail: per server instance, so a busy day can repeat an alert. Move this
// to the database if that gets noisy.
const lastSent = new Map<string, number>();

/** Posts to a Discord channel. Does nothing until ALERT_WEBHOOK_URL is set. */
export const sendAlert = async (scope: string, message: string) => {
  const url = process.env.ALERT_WEBHOOK_URL;
  if (!url) return;

  // Discord allows 2000 characters.
  const content = `Earshot, ${scope}: ${message}`.slice(0, 1500);
  if (Date.now() - (lastSent.get(content) ?? -Infinity) < QUIET_MS) return;
  if (lastSent.size > 100) lastSent.clear();
  lastSent.set(content, Date.now());

  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // Text from an error must not be able to ping people.
      body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // Already in the logs. Failing to alert must not break the request.
  }
};
