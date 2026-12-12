import "server-only";

export class RequestTooLarge extends Error {}

// Check the declared length before opening a file or allocating a buffer, but
// also enforce the limit on the actual stream (including chunked transfers).
export function boundedBody(request: Request, maxBytes: number) {
  if (Number(request.headers.get("content-length")) > maxBytes) throw new RequestTooLarge();
  if (!request.body) throw new SyntaxError("请求正文为空");
  let bytes = 0;
  return request.body.pipeThrough(new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      bytes += chunk.byteLength;
      if (bytes > maxBytes) throw new RequestTooLarge();
      controller.enqueue(chunk);
    },
  }));
}
