import sharp from "sharp";

export type MediaType = "image/png" | "image/jpeg" | "image/webp" | "image/gif" | "image/svg+xml";

export const EXTENSION: Record<MediaType, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
};

const MAX_PIXELS = 50_000_000;

/** Work out what a file really is from its first bytes. Never trust a header or a file name. */
export function sniff(buf: Buffer): MediaType | undefined {
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  if (/^GIF8[79]a/.test(buf.toString("latin1", 0, 6))) return "image/gif";
  const head = buf.toString("utf8", 0, 1024).replace(/^\uFEFF/, "").trimStart();
  if (/^(<\?xml[^>]*>\s*|<!--[\s\S]*?-->\s*|<!DOCTYPE svg[^>]*>\s*)*<svg[\s>]/i.test(head)) return "image/svg+xml";
  return undefined;
}

/** OpenAI takes PNG, JPEG and WebP as sources. Turn our own GIF and SVG results into PNG. */
export async function toEditable(buf: Buffer, type: MediaType): Promise<{ buf: Buffer; type: MediaType }> {
  if (type !== "image/gif" && type !== "image/svg+xml") return { buf, type };
  const png = await sharp(buf, { limitInputPixels: MAX_PIXELS }).png().toBuffer();
  return { buf: png, type: "image/png" };
}

/** Small WebP for the chat, so a reply does not carry the full-size file. */
export async function preview(buf: Buffer, edge: number): Promise<string | undefined> {
  try {
    const small = await sharp(buf, { limitInputPixels: MAX_PIXELS })
      .resize(edge, edge, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();
    return small.toString("base64");
  } catch {
    return undefined; // The hosted image is still fine, so a failed preview is not an error.
  }
}
