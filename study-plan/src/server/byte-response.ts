import "server-only";

/** One inclusive byte range. Multi-range responses are deliberately unsupported. */
export function byteRange(value: string | null, size: number) {
  if (!value) return { start: 0, end: size - 1, status: 200 };
  const match = /^bytes=(\d*)-(\d*)$/i.exec(value.trim());
  if (!match || !size) return null;
  const [, first, last] = match;
  if (!first) {
    const suffix = Number(last);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return null;
    return { start: Math.max(0, size - suffix), end: size - 1, status: 206 };
  }
  const start = Number(first);
  const end = last ? Math.min(Number(last), size - 1) : size - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end) return null;
  return { start, end, status: 206 };
}

/** Build the body only after the method, length and range have been checked. */
export function byteResponse(
  request: Pick<Request, "method" | "headers">,
  size: number,
  headers: Headers,
  stream: (start: number, end: number) => ReadableStream<Uint8Array>,
) {
  headers.set("Accept-Ranges", "bytes");
  headers.set("X-Content-Type-Options", "nosniff");
  const range = byteRange(request.headers.get("range"), size);
  if (!range) {
    headers.set("Content-Range", `bytes */${size}`);
    headers.delete("Content-Disposition");
    return new Response(null, { status: 416, headers });
  }

  const { start, end, status } = range;
  if (status === 206) headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  const length = String(end - start + 1);
  headers.set("Content-Length", length);
  // Next 16.5 strips framing headers from App Router responses. Keep the
  // verified length available to metadata clients even for a bodyless HEAD.
  headers.set("X-Content-Length", length);
  const body = request.method === "HEAD" || !size ? null : stream(start, end);
  return new Response(body, { status, headers });
}
