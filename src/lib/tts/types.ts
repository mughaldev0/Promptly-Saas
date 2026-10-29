export interface TtsOptions {
  /** BCP-47 language tag; defaults to navigator.language. */
  lang?: string;
  rate?: number;
  /** Start position as a 0..1 fraction of the text (snapped to the nearest word). */
  startAt?: number;
}

export interface TtsPlayback {
  play(): void;
  pause(): void;
  stop(): void;
  /** Seek to a 0..1 fraction of the total. */
  seek(fraction: number): void;
  /** Progress callback: fraction 0..1 of the full text/audio. */
  onProgress(cb: (fraction: number) => void): void;
  onEnd(cb: () => void): void;
  readonly duration: number;
}

export interface TtsProvider {
  speak(text: string, opts?: TtsOptions): TtsPlayback;
  synthesize(text: string, opts?: TtsOptions): Promise<Blob>;
  supportsExport: boolean;
  /** "demo" when exported audio is a placeholder tone, not real speech. */
  exportKind?: "demo" | "speech";
}
