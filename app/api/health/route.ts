import { authorized } from "@/lib/auth";
import { config, SERVER_VERSION } from "@/lib/config";

export const dynamic = "force-dynamic";

/** Public: is it up, and which version. With the secret: which settings are present, never their values. */
export function GET(req: Request): Response {
  const body: Record<string, unknown> = { status: "ok", version: SERVER_VERSION };
  if (authorized(req)) {
    const c = config();
    body.configured = { openaiKey: !!c.openaiKey, blobStorage: !!c.blobToken || !!process.env.BLOB_STORE_ID };
  }
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
