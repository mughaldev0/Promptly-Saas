import { zipSync, strToU8 } from "fflate";
import { getFs } from "./fs";

/** Downloads the whole virtual project as a .zip — no server involved. */
export async function downloadProjectZip(filename = "project.zip"): Promise<void> {
  const files = await getFs().list();
  const entries: Record<string, Uint8Array> = {};
  for (const f of files) entries[f.path] = strToU8(f.content);
  const zipped = zipSync(entries, { level: 6 });
  const blob = new Blob([zipped.buffer as ArrayBuffer], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
