import { SKS_UMAMI_CONFIG } from "../config/sks-analytics.js";

let initialized = false;

export function initAnalytics() {
  if (initialized || !SKS_UMAMI_CONFIG.enabled) {
    return;
  }
  if (!SKS_UMAMI_CONFIG.scriptUrl || !SKS_UMAMI_CONFIG.websiteId) {
    return;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(SKS_UMAMI_CONFIG.scriptUrl);
  } catch {
    return;
  }

  if (parsedUrl.protocol !== "https:") {
    return;
  }

  const script = document.createElement("script");
  script.defer = true;
  script.src = parsedUrl.toString();
  script.setAttribute("data-website-id", SKS_UMAMI_CONFIG.websiteId);

  if (SKS_UMAMI_CONFIG.domains) {
    script.setAttribute("data-domains", SKS_UMAMI_CONFIG.domains);
  }

  document.head.appendChild(script);
  initialized = true;
}

export function trackEvent(eventName, payload = {}) {
  if (typeof window === "undefined") {
    return;
  }
  if (window.umami && typeof window.umami.track === "function") {
    window.umami.track(eventName, payload);
  }
}