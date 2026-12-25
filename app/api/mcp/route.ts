import { createMcpHandler } from "mcp-handler";
import { authorized, unauthorized } from "@/lib/auth";
import { SERVER_NAME, SERVER_VERSION } from "@/lib/config";
import { registerTools } from "@/lib/tools";

/** Image generation can take minutes. Keep OPENAI_TIMEOUT_MS below this. */
export const maxDuration = 300;
export const dynamic = "force-dynamic";

const handler = createMcpHandler(registerTools, {
  serverInfo: { name: SERVER_NAME, version: SERVER_VERSION },
  instructions:
    "Makes and edits images with OpenAI and hosts them at public URLs. Images cost money, so draft at low quality and " +
    "raise it once for the final. Use list_images to find earlier work before making it again.",
});

async function guarded(req: Request): Promise<Response> {
  return authorized(req) ? handler(req) : unauthorized();
}

export { guarded as GET, guarded as POST, guarded as DELETE };
