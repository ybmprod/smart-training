import type { NextConfig } from "next";
import path from "node:path";

const isDev = process.env.NODE_ENV !== "production";
const enableHsts = process.env.ENABLE_HSTS === "true";

// Baseline CSP compatible with Next.js bootstrap scripts and Tailwind runtime.
// Tighten to a nonce/hash policy when deploying behind a production proxy.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`,
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(enableHsts
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=31536000; includeSubDomains",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  // Pages read the session cookie and database per request; keep the standard
  // dynamic rendering model instead of Cache Components (which forbids
  // `export const dynamic = "force-dynamic"` and requires Suspense boundaries
  // around every uncached data read).
  cacheComponents: false,
  // Keep the hand-maintained project AGENTS.md untouched during next dev/build.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  logging: {
    // Never echo raw magic-link tokens or private file keys into dev request logs.
    incomingRequests: {
      ignore: [/^\/magic(\/|$)/i, /^\/api\/magic(\/|$)/i, /^\/api\/files(\/|$)/i],
    },
  },
  allowedDevOrigins: [
    "127.0.0.1",
    "localhost",
    "192.168.43.144",
    "*.test",
    "*.local",
  ],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
  turbopack: {
    // node_modules is a junction to ../.dependancies/next-js/node_modules, which
    // sits outside this project folder. Point the workspace root at the shared
    // Laragon www directory so Turbopack may resolve the linked packages.
    root: path.resolve(__dirname, ".."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
