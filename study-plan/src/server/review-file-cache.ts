import "server-only";

export type ReviewBytes = { parts: Buffer[]; length: number };

type Entry = { data: ReviewBytes; expiry: NodeJS.Timeout };

/** Only static, verified content belongs here. Access decisions stay per request. */
export class ReviewFileCache {
  private readonly pending = new Map<string, Promise<ReviewBytes>>();
  private readonly ready = new Map<string, Entry>();
  private retained = 0;

  constructor(private readonly capacity: number, private readonly idleMs: number) {}

  private evict(key: string) {
    const entry = this.ready.get(key);
    if (!entry) return;
    clearTimeout(entry.expiry);
    this.retained -= entry.data.length;
    this.ready.delete(key);
  }

  read(key: string, load: () => Promise<ReviewBytes>): Promise<ReviewBytes> {
    const hit = this.ready.get(key);
    if (hit) {
      hit.expiry.refresh();
      this.ready.delete(key);
      this.ready.set(key, hit);
      return Promise.resolve(hit.data);
    }
    const active = this.pending.get(key);
    if (active) return active;
    const request = Promise.resolve().then(load).then(data => {
      if (data.length > 0 && data.length <= this.capacity) {
        for (const oldest of this.ready.keys()) {
          if (this.retained + data.length <= this.capacity) break;
          this.evict(oldest);
        }
        const expiry = setTimeout(() => this.evict(key), this.idleMs);
        expiry.unref();
        this.ready.set(key, { data, expiry });
        this.retained += data.length;
      }
      return data;
    }).finally(() => this.pending.delete(key));
    this.pending.set(key, request);
    return request;
  }
}

/** Stream a verified inclusive range in bounded chunks. Never expose mutable
 * cache buffers or assemble a second full-size copy for a slow reader. */
export function reviewStream(parts: readonly Buffer[], start: number, end: number) {
  let part = 0;
  let offset = start;
  let remaining = end - start + 1;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (!remaining) return controller.close();
      while (part < parts.length && offset >= parts[part].length) {
        offset -= parts[part++].length;
      }
      const source = parts[part];
      if (!source) throw new Error("Incomplete review file");
      const count = Math.min(remaining, source.length - offset, 64 * 1024);
      controller.enqueue(new Uint8Array(source.subarray(offset, offset + count)));
      offset += count;
      remaining -= count;
      if (!remaining) controller.close();
    },
  });
}
