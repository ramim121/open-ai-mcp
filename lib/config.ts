/** Every environment variable the server reads, in one place. Read lazily so tests can change them. */

export const SERVER_NAME = "openai-image-remote-mcp";
export const SERVER_VERSION = "2.0.1";

/** Folder inside the Blob store. list_images and delete_image never look outside it. */
export const IMAGE_PREFIX = "images/";

export const LIMITS = {
  promptChars: 32_000,
  variations: 4,
  editImages: 16,
  /** Largest source image we download, in bytes. */
  sourceBytes: 20 * 1024 * 1024,
  /** All source images of one edit together, in bytes. */
  sourceBytesTotal: 60 * 1024 * 1024,
  /** Raw base64 we are willing to put in one reply. Vercel caps a response at about 4.5 MB. */
  inlineBase64Chars: 3_000_000,
  deletePerCall: 20,
} as const;

function positiveInt(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

export function config() {
  const env = process.env;
  return {
    openaiKey: env.OPENAI_API_KEY?.trim() || undefined,
    mcpSecret: env.MCP_SECRET || undefined,
    blobToken: env.BLOB_READ_WRITE_TOKEN || undefined,
    openaiBaseUrl: (env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/+$/, ""),
    /** Overrides what "auto" uses for everyday images. */
    defaultModel: env.OPENAI_IMAGE_MODEL?.trim() || undefined,
    /** Text model that writes SVG files. "off" leaves the choice to OpenAI, for accounts that cannot pick one. */
    svgModel: env.OPENAI_SVG_MODEL?.trim() || "gpt-6-luna",
    /** One OpenAI call. Must stay below the route's maxDuration (300 s) to leave time for uploads. */
    openaiTimeoutMs: positiveInt(env.OPENAI_TIMEOUT_MS, 270_000),
    /** Local development only. Vercel always sets VERCEL, which turns this off. */
    allowPrivateHosts: env.ALLOW_PRIVATE_IMAGE_HOSTS === "true" && !env.VERCEL,
  };
}
