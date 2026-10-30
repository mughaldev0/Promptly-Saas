/**
 * Feature flags for the planned Token Studio design canvas.
 * While `enabled` is false the view_design tool is hidden from the router and
 * tool list, and the DESIGN CANVAS system module is excluded.
 */
export const studioFlags = { enabled: false };

/** Test/dev helper. */
export function setStudioEnabled(enabled: boolean) {
  studioFlags.enabled = enabled;
}
