/** Hard limits for the virtual file system. Exceeding them returns a typed error, never a crash. */
export const fsLimits = {
  maxFiles: 500,
  maxFileBytes: 200 * 1024,
  maxTotalBytes: 5 * 1024 * 1024,
  maxPathLength: 200,
  maxSegmentLength: 80,
} as const;

export const fsErrors = {
  INVALID_PATH: "INVALID_PATH",
  BLOCKED_PATH: "BLOCKED_PATH",
  NOT_FOUND: "NOT_FOUND",
  FILE_EXISTS: "FILE_EXISTS",
  NOT_EMPTY: "NOT_EMPTY",
  TOO_MANY_FILES: "TOO_MANY_FILES",
  FILE_TOO_LARGE: "FILE_TOO_LARGE",
  QUOTA_EXCEEDED: "QUOTA_EXCEEDED",
} as const;
