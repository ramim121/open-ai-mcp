import { del, head, list, put } from "@vercel/blob";
import { IMAGE_PREFIX } from "./config";
import { EXTENSION, sniff } from "./media";
import { SHOWCASE_URLS } from "./showcase";

export type StoredImage = { url: string; name: string; bytes: number; createdAt: Date };

/** images/<time>-<model>-<prompt words>[-n]-<random>.<ext>: sorts by date and explains itself without a database. */
export function imageName(prompt: string, modelId: string, ext: string, index: number, total: number, now: Date): string {
  const stamp = now.toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const model = modelId.replace(/^gpt-image-/, "").replace(/[^a-z0-9.]+/g, "-");
  const slug = prompt.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40).replace(/^-+|-+$/g, "") || "image";
  return `${IMAGE_PREFIX}${stamp}-${model}-${slug}${total > 1 ? `-${index + 1}` : ""}.${ext}`;
}

export async function saveImages(files: Buffer[], prompt: string, modelId: string): Promise<string[]> {
  const now = new Date();
  return Promise.all(
    files.map(async (file, i) => {
      const type = sniff(file) ?? "image/png";
      const name = imageName(prompt, modelId, EXTENSION[type], i, files.length, now);
      const { url } = await put(name, file, {
        access: "public",
        contentType: type,
        addRandomSuffix: true, // keeps the public address unguessable
        cacheControlMaxAge: 31_536_000,
        abortSignal: AbortSignal.timeout(25_000), // the function has about 30 s left after OpenAI
      });
      return url;
    }),
  );
}

/** Newest first. Blob lists oldest first, so every page has to be read. */
export async function listImages(limit: number, search?: string): Promise<{ total: number; images: StoredImage[] }> {
  const all: StoredImage[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: IMAGE_PREFIX, limit: 1000, cursor });
    for (const b of page.blobs) {
      all.push({ url: b.url, name: b.pathname.slice(IMAGE_PREFIX.length), bytes: b.size, createdAt: new Date(b.uploadedAt) });
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  const words = search?.toLowerCase().split(/\s+/).filter(Boolean) ?? [];
  const found = all
    .filter((img) => words.every((w) => img.name.toLowerCase().includes(w)))
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return { total: found.length, images: found.slice(0, limit) };
}

/** Delete one hosted image. Checks that it exists in this store and is one of our images. */
export async function deleteImage(url: string): Promise<void> {
  const path = decodeURIComponent(new URL(url).pathname).replace(/^\/+/, "");
  if (!path.startsWith(IMAGE_PREFIX) || path.includes("..")) throw new Error("not an image made by this server");
  const blob = await head(path); // throws when it is not in this store
  if (blob.url !== url.split(/[?#]/)[0]) throw new Error("not in this server's storage");
  if (SHOWCASE_URLS.has(blob.url)) throw new Error("shown on the landing page, so it is kept");
  await del(blob.url);
}
