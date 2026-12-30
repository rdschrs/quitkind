import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const publicDir = join(projectRoot, "public");

const apiUrl = process.env.VITE_API_URL || "http://127.0.0.1:8000";
const connectSrc = ["'self'", apiUrl];

if (process.env.VITE_POSTHOG_KEY) {
  connectSrc.push(process.env.VITE_POSTHOG_HOST || "https://us.i.posthog.com");
}

const csp = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  `connect-src ${connectSrc.join(" ")}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const headers = `/*
  Content-Security-Policy: ${csp}
  Referrer-Policy: strict-origin-when-cross-origin
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Permissions-Policy: camera=(), microphone=(), geolocation=()
`;

const redirects = "/* /index.html 200\n";

mkdirSync(publicDir, { recursive: true });
writeFileSync(join(publicDir, "_headers"), headers, "utf8");
writeFileSync(join(publicDir, "_redirects"), redirects, "utf8");
