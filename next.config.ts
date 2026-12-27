import type { NextConfig } from "next";

// ─────────────────────────────────────────────────────────────────────
// Phase 0: Vercel-ready config (replaces the old static-export config)
// ─────────────────────────────────────────────────────────────────────
// The old config used `output: "export"` for GitHub Pages. That mode
// cannot run Server Components, Server Actions, or Route Handlers — all
// of which are required from Phase 3 onward. The new config uses the
// default Next.js output mode (Vercel Node.js runtime) and adds:
//   - Strict Content Security Policy + security headers
//   - next/image with the Supabase Storage domain allowlisted
//   - 'unsafe-eval' only in development (Next.js HMR requires it)
// ─────────────────────────────────────────────────────────────────────

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseHost = supabaseUrl ? new URL(supabaseUrl).host : "";
const isDev = process.env.NODE_ENV === "development";

// 'unsafe-eval' is required by Next.js dev mode (HMR + source maps).
// In production, it MUST be removed — strict-eval is enough for prod builds.
const scriptSrc = isDev
  ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
  : "script-src 'self' 'unsafe-inline'";

const securityHeaders = [
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "img-src 'self' data:" +
        (supabaseHost ? " https://" + supabaseHost : "") +
        " https://*.tile.openstreetmap.org https://*.openfreemap.org",
      scriptSrc,
      // MapLibre runs its GeoJSON/vector processing in a blob: worker.
      "worker-src 'self' blob:",
      "style-src 'self' 'unsafe-inline'",
      "connect-src 'self'" +
        (supabaseHost ? " https://" + supabaseHost : "") +
        " https://api.openrouter.ai https://api.stripe.com",
      "font-src 'self' data:",
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: supabaseHost
      ? [
          {
            protocol: "https" as const,
            hostname: supabaseHost,
            pathname: "/storage/v1/object/public/**",
          },
        ]
      : [],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
