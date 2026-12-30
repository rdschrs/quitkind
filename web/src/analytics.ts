import posthog from "posthog-js";

let initialized = false;

function hasAnalyticsConfig() {
  return Boolean(import.meta.env.VITE_POSTHOG_KEY);
}

function isLocalHost() {
  return ["localhost", "127.0.0.1"].includes(window.location.hostname);
}

export function initAnalytics() {
  if (initialized || !hasAnalyticsConfig() || isLocalHost()) return false;

  posthog.init(import.meta.env.VITE_POSTHOG_KEY, {
    api_host: import.meta.env.VITE_POSTHOG_HOST || "https://us.i.posthog.com",
    defaults: "2026-01-30",
    autocapture: false,
    capture_pageview: false,
  });
  initialized = true;
  return true;
}

async function pseudonymousAnalyticsId(userId: string) {
  const scopedId = `quitkind:${userId}`;

  if (crypto.subtle) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(scopedId));
    return `qk_${Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("")
      .slice(0, 32)}`;
  }

  let hash = 0;
  for (const character of scopedId) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }
  return `qk_${hash.toString(16)}`;
}

export async function identifyAnalyticsUser(userId: string) {
  if (!initialized) return;
  posthog.identify(await pseudonymousAnalyticsId(userId));
}

export function captureAnalytics(eventName: string, properties?: Record<string, string | number | boolean | null>) {
  if (!initialized) return;
  posthog.capture(eventName, properties);
}

export function resetAnalytics() {
  if (!initialized) return;
  posthog.reset();
}
