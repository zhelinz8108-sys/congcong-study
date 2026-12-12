import "server-only";
import { constants, type ReadStream } from "node:fs";
import { open } from "node:fs/promises";
import { Readable } from "node:stream";
import type { NextRequest } from "next/server";
import { FAMILY_ACCESS_COOKIE, verifyFamilyAccessToken } from "@/lib/family-access";
import { byteResponse } from "./byte-response";

export function familyAccessDenied(request: NextRequest) {
  if (verifyFamilyAccessToken(request.cookies.get(FAMILY_ACCESS_COOKIE)?.value).allowed) return null;
  return new Response(request.method === "HEAD" ? null : "Unauthorized", {
    status: 401, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });
}

/** Use one descriptor for metadata and reads, including range requests. */
export async function fileResponse(request: Request, file: string, headers: Headers, upload = false) {
  const flags = constants.O_RDONLY | constants.O_NONBLOCK | (upload ? constants.O_NOFOLLOW : 0);
  const handle = await open(/*turbopackIgnore: true*/ file, flags);
  let source: ReadStream | undefined;
  try {
    const details = await handle.stat();
    if (!details.isFile()) throw new Error("Not a regular file");
    if (upload) headers.set("Last-Modified", details.mtime.toUTCString());
    return byteResponse(request, details.size, headers, (start, end) => {
      // The Web stream cancels the Node stream, which closes its descriptor.
      // Count chunks explicitly so a slow client cannot queue the entire file.
      source = handle.createReadStream({ start, end, autoClose: true, signal: request.signal });
      return Readable.toWeb(source, { strategy: { highWaterMark: 1 } }) as ReadableStream<Uint8Array>;
    });
  } catch (error) {
    source?.destroy();
    throw error;
  } finally {
    if (!source) await handle.close();
  }
}

type Media = { file: string; type: string; downloadName?: string };
type Context = { params: Promise<{ asset: string }> };

export function mediaHandler(
  resolve: (asset: string, request: NextRequest) => Media | null | undefined,
  unavailable = "Media not installed",
) {
  return async function serve(request: NextRequest, context: Context) {
    const denied = familyAccessDenied(request);
    if (denied) return denied;
    const { asset } = await context.params;
    const headers = new Headers({ "Cache-Control": "private, no-store", Vary: "Cookie" });
    try {
      const entry = resolve(asset, request);
      if (!entry) return new Response(request.method === "HEAD" ? null : "Not found", { status: 404, headers });
      headers.set("Content-Type", entry.type);
      headers.set("Cache-Control", "private, max-age=3600");
      if (entry.downloadName) headers.set("Content-Disposition", `attachment; filename="${entry.downloadName}"`);
      return await fileResponse(request, entry.file, headers);
    } catch {
      return new Response(request.method === "HEAD" ? null : unavailable, {
        status: 503, headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
      });
    }
  };
}
