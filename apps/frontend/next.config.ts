import type { NextConfig } from "next";

// React's dev build uses eval() to rebuild call stacks; production must never allow it.
const devScriptEval = process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'";

const isProd = process.env.NODE_ENV === "production";
// Exactly the origins the browser may call: this site, the API and Google sign-in (plus localhost only in development).
const apiOrigin = (() => { try { return new URL(process.env.NEXT_PUBLIC_API_URL ?? "").origin; } catch { return ""; } })();
const connectSrc = ["'self'", apiOrigin, "https://accounts.google.com", ...(isProd ? [] : ["http://localhost:*", "http://127.0.0.1:*"])].filter(Boolean).join(" ");
// Set NEXT_IMAGE_HOSTS (comma-separated) to stop /_next/image proxying arbitrary HTTPS hosts; unset keeps the permissive default.
const imageHosts = (process.env.NEXT_IMAGE_HOSTS ?? "").split(",").map((h) => h.trim()).filter(Boolean);

const nextConfig: NextConfig = {
  reactCompiler: true,
  output: "standalone",
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: (imageHosts.length ? imageHosts : ["**"]).map((hostname) => ({ protocol: "https" as const, hostname })),
  },
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        { key: "Content-Security-Policy", value: "default-src 'self'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'; img-src 'self' data: blob: https:; font-src 'self' data:; style-src 'self' 'unsafe-inline' https://accounts.google.com/gsi/style; script-src 'self' 'unsafe-inline'" + devScriptEval + " https://accounts.google.com/gsi/client; frame-src https://accounts.google.com/gsi/; connect-src " + connectSrc },
      ],
    }];
  },
};

export default nextConfig;
