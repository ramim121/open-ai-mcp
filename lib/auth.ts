import { createHash, timingSafeEqual } from "node:crypto";
import { config } from "./config";

/** Compare hashes, so neither the content nor the length of the secret leaks through timing. */
function same(a: string, b: string): boolean {
  const hash = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(hash(a), hash(b));
}

/** Shared-secret check. Accepts ?k=<secret> or Authorization: Bearer <secret>. */
export function authorized(req: Request): boolean {
  const secret = config().mcpSecret;
  if (!secret) return false; // fail closed if the server is misconfigured
  const fromQuery = new URL(req.url).searchParams.get("k");
  const fromHeader = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  return [fromQuery, fromHeader].some((given) => !!given && same(given, secret));
}

export function unauthorized(): Response {
  return new Response("Unauthorized", {
    status: 401,
    headers: { "WWW-Authenticate": 'Bearer realm="openai-image-mcp"' },
  });
}
