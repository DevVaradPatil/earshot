/** @type {import('next').NextConfig} */

const supabaseHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).host;
  } catch {
    // Falls back to the historical hardcoded value so a missing env var
    // does not break local builds.
    return "cbtxuixvqgfsqnidxutk.supabase.co";
  }
})();

// Cloudflare host for imported music, deployed from media/.
const mediaUrl =
  process.env.NEXT_PUBLIC_MEDIA_URL ||
  "https://music-library.chroma-color-game.workers.dev";

const isDev = process.env.NODE_ENV === "development";

const securityHeaders = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  // 'unsafe-inline' stays for scripts: Next inlines its bootstrap data, and
  // nonces would force every page to be dynamic.
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      // va.vercel-scripts.com serves @vercel/analytics and speed-insights.
      // React needs eval in development only.
      `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://js.stripe.com https://va.vercel-scripts.com`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "media-src 'self' blob: https:",
      `connect-src 'self' https://${supabaseHost} wss://${supabaseHost} https://api.stripe.com https://vitals.vercel-insights.com${isDev ? " ws:" : ""}`,
      "frame-src https://js.stripe.com https://hooks.stripe.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
];

const nextConfig = {
  env: { NEXT_PUBLIC_MEDIA_URL: mediaUrl },
  poweredByHeader: false,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: supabaseHost },
      new URL(`${mediaUrl}/**`),
      // OAuth avatars (Google / GitHub) are rendered via next/image.
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
    ],
  },
  async redirects() {
    return [
      {
        // The address before the app was called Earshot. Stripe webhooks and
        // the daily health check may still go there, and follow no redirects.
        source: "/:path((?!api/).*)",
        has: [{ type: "host", value: "spotify-2-o.vercel.app" }],
        destination: "https://earshot-music.vercel.app/:path",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

module.exports = nextConfig;
