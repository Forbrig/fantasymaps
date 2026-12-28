import type { NextConfig } from "next";

// The site is published on GitHub Pages, which only serves ready-made files
// under /fantasymaps. The pipeline sets GITHUB_PAGES for that build.
// Accounts (Phase 3) will need a real server. The settings for it, such as the
// security headers, are used in every other build.
const isGitHubPages = process.env.GITHUB_PAGES === "true";

const gitHubPagesConfig: NextConfig = {
  reactStrictMode: true,
  output: "export",
  basePath: "/fantasymaps",
  trailingSlash: true,
  images: { unoptimized: true },
  env: { NEXT_PUBLIC_BASE_PATH: "/fantasymaps" },
};

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseHost = supabaseUrl ? new URL(supabaseUrl).host : "";
const isDev = process.env.NODE_ENV === "development";

// 'unsafe-eval' is required by Next.js dev mode (HMR + source maps).
// 'wasm-unsafe-eval' lets the AI models of the map editor run.
// In production, it MUST be removed — strict-eval is enough for prod builds.
const scriptSrc = isDev
  ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
  : "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'";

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
      "img-src 'self' data: blob:" +
        (supabaseHost ? " https://" + supabaseHost : "") +
        " https://*.tile.openstreetmap.org https://*.openfreemap.org",
      scriptSrc,
      // MapLibre runs its GeoJSON/vector processing in a blob: worker.
      "worker-src 'self' blob:",
      "style-src 'self' 'unsafe-inline'",
      "connect-src 'self' blob:" +
        (supabaseHost ? " https://" + supabaseHost : "") +
        " https://api.openrouter.ai https://api.stripe.com",
      "font-src 'self' data:",
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
];

const serverConfig: NextConfig = {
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

export default isGitHubPages ? gitHubPagesConfig : serverConfig;
