/**
 * Builder preview access. The design canvas is still being built and is not
 * public: the preview button only shows on the editor preview / localhost, or
 * when `localStorage["promptly:builder-preview"] = "1"` is set on a device.
 * The published site never shows it by default.
 */
export const BUILDER_KEY = "promptly:builder-preview";

export function canSeeBuilder(host = typeof location !== "undefined" ? location.hostname : ""): boolean {
  try {
    if (typeof localStorage !== "undefined") {
      const v = localStorage.getItem(BUILDER_KEY);
      if (v === "0") return false;
      if (v === "1") return true;
    }
  } catch { /* storage unavailable */ }
  return host === "localhost" || host === "127.0.0.1" || host.startsWith("id-preview--") || host.endsWith(".lovableproject.com");
}
