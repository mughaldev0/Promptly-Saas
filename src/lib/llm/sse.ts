/**
 * Server-Sent Events parser over a fetch ReadableStream. Pure and robust:
 * handles chunk boundaries inside lines, CRLF, comment lines, multi-line
 * data fields, `event:` names, a final unterminated event, and AbortSignal.
 */

export interface SseEvent {
  /** Value of the `event:` field, if present. */
  event?: string;
  /** Concatenated `data:` lines, joined with "\n". */
  data: string;
}

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === "AbortError";
}

export async function* parseSse(
  stream: ReadableStream<Uint8Array>,
  signal?: AbortSignal,
): AsyncGenerator<SseEvent> {
  if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let dataLines: string[] = [];
  let eventName: string | undefined;

  const dispatch = (): SseEvent | null => {
    if (dataLines.length === 0) {
      eventName = undefined;
      return null;
    }
    const ev: SseEvent = { data: dataLines.join("\n") };
    if (eventName !== undefined) ev.event = eventName;
    dataLines = [];
    eventName = undefined;
    return ev;
  };

  const onAbort = () => {
    void reader.cancel().catch(() => undefined);
  };
  signal?.addEventListener("abort", onAbort, { once: true });

  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      // Extract complete lines; keep the remainder in the buffer.
      let start = 0;
      for (let i = 0; i < buffer.length; i++) {
        const ch = buffer[i];
        if (ch !== "\n" && ch !== "\r") continue;
        const line = buffer.slice(start, i);
        // Skip \r\n as one terminator.
        if (ch === "\r" && buffer[i + 1] === "\n") i++;
        start = i + 1;
        const ev = handleLine(line);
        if (ev) yield ev;
      }
      buffer = buffer.slice(start);
    }

    // Final flush: decoder remainder + unterminated line/event.
    buffer += decoder.decode();
    if (buffer.length > 0) {
      const ev = handleLine(buffer);
      if (ev) yield ev;
    }
    const tail = dispatch();
    if (tail) yield tail;
  } catch (err) {
    if (signal?.aborted || isAbortError(err)) throw new DOMException("Aborted", "AbortError");
    throw err;
  } finally {
    signal?.removeEventListener("abort", onAbort);
    try {
      reader.releaseLock();
    } catch {
      /* already released */
    }
  }

  function handleLine(line: string): SseEvent | null {
    if (line === "") return dispatch(); // blank line ends an event
    if (line.startsWith(":")) return null; // comment / keep-alive
    const colon = line.indexOf(":");
    const field = colon === -1 ? line : line.slice(0, colon);
    let value = colon === -1 ? "" : line.slice(colon + 1);
    if (value.startsWith(" ")) value = value.slice(1);
    if (field === "data") dataLines.push(value);
    else if (field === "event") eventName = value;
    // id / retry are ignored.
    return null;
  }
}
