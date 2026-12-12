import "server-only";
import { boundedBody } from "@/server/bounded-body";

export async function readJsonObject(request: Request, maxBytes = 16 * 1024): Promise<Record<string, unknown>> {
  const value: unknown = await new Response(boundedBody(request, maxBytes)).json();
  if (!value || Array.isArray(value) || typeof value !== "object") throw new SyntaxError("请求格式错误");
  return value as Record<string, unknown>;
}
