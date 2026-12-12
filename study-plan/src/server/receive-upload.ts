import "server-only";
import { randomUUID } from "node:crypto";
import { link, mkdir, open, stat, unlink } from "node:fs/promises";
import { dirname } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";
import Busboy from "@fastify/busboy";
import { boundedBody, RequestTooLarge } from "@/server/bounded-body";
import { getStorageFilePath, getStorageUrl } from "@/lib/storage";

const bucket = "study-uploads";
const configuredLimit = Number(process.env.MAX_UPLOAD_BYTES);
const maxBytes = Number.isSafeInteger(configuredLimit) && configuredLimit > 0
  ? configuredLimit : 250 * 1024 * 1024;
const maxFormBytes = maxBytes + 64 * 1024;

export class UploadError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

function sizeError() {
  return new UploadError(`文件不能为空，且不能超过 ${Math.ceil(maxBytes / 1024 / 1024)} MB`, 413);
}

function multipartParser(request: Request) {
  if (Number(request.headers.get("content-length")) > maxFormBytes) throw sizeError();
  const type = request.headers.get("content-type") ?? "";
  if (!/^multipart\/form-data\s*;/i.test(type)) throw new UploadError("请选择要上传的文件");
  try {
    return new Busboy({
      headers: { "content-type": type },
      limits: { fileSize: maxBytes, files: 1, fields: 0, parts: 1, headerSize: 16 * 1024 },
    });
  } catch {
    throw new UploadError("文件上传格式错误");
  }
}

type Upload = { name: string; mime: string; url: string };

export async function receiveUpload(request: Request): Promise<Upload> {
  if (!request.body) throw new UploadError("没有上传文件");
  const parser = multipartParser(request);
  const temp = getStorageFilePath(bucket, `.${randomUUID()}.part`);
  await mkdir(/*turbopackIgnore: true*/ dirname(temp), { recursive: true });
  const file = await open(/*turbopackIgnore: true*/ temp, "wx", 0o600);
  const controller = new AbortController();
  let saved: Upload | undefined;
  let destination = "";
  let writing: Promise<void> | undefined;
  let writeFailed = false;
  let invalid = false;
  let exceeded = false;
  let incomplete = false;
  for (const event of ["fieldsLimit", "partsLimit", "filesLimit"]) {
    parser.once(event, () => { invalid = true; });
  }
  try {
    parser.on("file", (field, stream, name, _encoding, mime) => {
      if (field !== "file" || !name) {
        stream.resume();
        return;
      }
      stream.once("limit", () => { exceeded = true; });
      const ext = name.includes(".") ? name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 12) : "";
      const key = randomUUID() + (ext ? "." + ext : "");
      destination = getStorageFilePath(bucket, key);
      saved = { name, mime, url: getStorageUrl(bucket, key) };
      const target = file.createWriteStream();
      target.on("error", (error: NodeJS.ErrnoException) => {
        if (error.code && error.code !== "ABORT_ERR") writeFailed = true;
      });
      writing = pipeline(stream, target, { signal: controller.signal }).catch((error) => {
        incomplete = true;
        parser.destroy(error);
      });
    });
    try {
      const body = boundedBody(request, maxFormBytes);
      await pipeline(Readable.fromWeb(body as ReadableStream<Uint8Array>), parser);
      await writing;
    } catch (error) {
      if (error instanceof RequestTooLarge) throw sizeError();
      if (writeFailed) throw error;
      throw new UploadError("上传中断，请重新选择文件");
    }
    if (writeFailed) throw new Error("File write failed");
    if (incomplete) throw new UploadError("上传中断，请重新选择文件");
    if (invalid) {
      throw new UploadError("每次只能上传一个文件");
    }
    if (!saved) throw new UploadError("没有上传文件");
    const { size } = await stat(/*turbopackIgnore: true*/ temp);
    if (exceeded || !size || size > maxBytes) throw sizeError();
    // Publish only complete files. A hard link in the same directory cannot replace an existing file.
    await link(/*turbopackIgnore: true*/ temp, destination);
    return saved;
  } finally {
    controller.abort();
    await writing;
    await file.close();
    await unlink(/*turbopackIgnore: true*/ temp);
  }
}
