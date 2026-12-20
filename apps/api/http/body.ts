import { problem } from "@workspace/contracts/errors";
import type { z } from "zod";
export async function readText(request: Request, maxBytes = 16_384) {
  if (Number(request.headers.get("content-length")) > maxBytes)
    throw problem(400, "Request too large.");
  const stream = request.body;
  if (!stream) return "";
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const next = await reader.read();
    if (next.done) break;
    size += next.value.length;
    if (size > maxBytes) {
      await reader.cancel();
      throw problem(400, "Request too large.");
    }
    chunks.push(next.value);
  }
  return Buffer.concat(chunks).toString("utf8");
}
export function validate<T>(input: unknown, schema: z.ZodType<T>) {
  const result = schema.safeParse(input);
  if (!result.success) throw problem(400, result.error.issues[0]?.message ?? "Invalid input.");
  return result.data;
}
export async function body<T>(request: Request, schema: z.ZodType<T>) {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    throw problem(400, "Expected JSON.");
  const text = await readText(request);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw problem(400, "Malformed JSON.");
  }
  return validate(raw, schema);
}
