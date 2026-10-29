/** ULID-style sortable ids: time-ordered prefix + random suffix. */

const BASE36 = "0123456789abcdefghijklmnopqrstuvwxyz";

function toBase36(value: number, length: number): string {
  let out = "";
  let v = value;
  for (let i = 0; i < length; i++) {
    out = BASE36[v % 36] + out;
    v = Math.floor(v / 36);
  }
  return out;
}

let lastTime = 0;
let counter = 0;

/**
 * Creates a sortable unique id (`<time><counter><random>`).
 * Ids created later sort after earlier ones, even within the same millisecond.
 */
export function createId(prefix = "msg"): string {
  const now = Date.now();
  if (now === lastTime) {
    counter = (counter + 1) % 36 ** 3;
  } else {
    lastTime = now;
    counter = Math.floor(Math.random() * 36 ** 3);
  }
  const rand = Math.floor(Math.random() * 36 ** 4);
  return `${prefix}_${toBase36(now, 10)}${toBase36(counter, 3)}${toBase36(rand, 4)}`;
}
