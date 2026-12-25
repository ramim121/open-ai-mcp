import http from "node:http";
import type { AddressInfo } from "node:net";
import sharp from "sharp";

/** Stand-ins for OpenAI, Vercel Blob and an image host, so tests cost nothing and need no network. */

export type Call = { method: string; path: string; headers: http.IncomingHttpHeaders; body: Buffer };
type Answer = { status?: number; headers?: Record<string, string>; body?: unknown; delayMs?: number };

export type Mock = Awaited<ReturnType<typeof startMocks>>;

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><circle cx="32" cy="32" r="30" fill="#c33"/></svg>';

export const makePng = (width = 64, height = 64) =>
  sharp({ create: { width, height, channels: 4, background: { r: 200, g: 40, b: 40, alpha: 0.5 } } }).png().toBuffer();

async function listen(handler: http.RequestListener) {
  const server = http.createServer(handler);
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return { server, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
}

async function read(req: http.IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  return Buffer.concat(chunks);
}

export async function startMocks() {
  const png = await makePng();
  const output: Record<string, Buffer> = {
    png,
    webp: await sharp(png).webp().toBuffer(),
    jpeg: await sharp(png).jpeg().toBuffer(),
    gif: await sharp(png).gif().toBuffer(),
    svg: Buffer.from(SVG),
  };
  const openaiCalls: Call[] = [];
  /** Answers to give before falling back to success. */
  const queue: Answer[] = [];
  const blobs = new Map<string, { body: Buffer; type: string; uploadedAt: string }>();
  const files = new Map<string, Answer & { raw?: Buffer }>();

  const openai = await listen(async (req, res) => {
    const body = await read(req);
    openaiCalls.push({ method: req.method!, path: req.url!, headers: req.headers, body });
    const next = queue.shift();
    if (next?.delayMs) await new Promise((r) => setTimeout(r, next.delayMs));
    if (next?.status) {
      res.writeHead(next.status, { "content-type": "application/json", "x-request-id": "req_test", ...next.headers });
      return res.end(JSON.stringify(next.body ?? {}));
    }
    res.setHeader("content-type", "application/json");
    if (req.url!.startsWith("/models/")) return res.end(JSON.stringify({ id: req.url!.slice(8) }));
    const json = req.headers["content-type"]?.includes("application/json") ? JSON.parse(body.toString()) : undefined;
    const field = (name: string) =>
      json ? json[name] : new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r]*)`).exec(body.toString("latin1"))?.[1];
    const b64 = output[field("output_format") ?? "png"]!.toString("base64");
    res.end(
      JSON.stringify({
        data: Array.from({ length: Number(field("n") ?? 1) }, () => ({ b64_json: b64 })),
        size: "1024x1024",
        quality: field("quality"),
        ...(field("output_format") === "svg" && {
          svg_usage: { model: "gpt-6-luna", input_tokens: 1000, output_tokens: 800, total_tokens: 1800 },
        }),
        usage: { input_tokens: 100, output_tokens: 1000, total_tokens: 1100, input_tokens_details: { text_tokens: 100, image_tokens: 0 } },
      }),
    );
  });

  const STORE_HOST = "https://teststore.public.blob.vercel-storage.com/";
  let blobHost = STORE_HOST;
  const blob = await listen(async (req, res) => {
    const body = await read(req);
    const url = new URL(req.url!, "http://x");
    res.setHeader("content-type", "application/json");
    const describe = (pathname: string) => ({
      url: blobHost + pathname, downloadUrl: `${blobHost + pathname}?download=1`, pathname,
      size: blobs.get(pathname)!.body.length, uploadedAt: blobs.get(pathname)!.uploadedAt,
      contentType: blobs.get(pathname)!.type, contentDisposition: "inline", cacheControl: "", etag: "e",
    });
    if (req.method === "PUT") {
      let pathname = url.searchParams.get("pathname")!;
      if (req.headers["x-add-random-suffix"] === "1") pathname = pathname.replace(/(\.\w+)$/, `-r${blobs.size}$1`);
      blobs.set(pathname, { body, type: String(req.headers["x-content-type"]), uploadedAt: new Date(Date.now() + blobs.size).toISOString() });
      return res.end(JSON.stringify(describe(pathname)));
    }
    if (url.pathname.endsWith("/delete")) {
      for (const u of JSON.parse(body.toString()).urls) blobs.delete(String(u).replace(blobHost, ""));
      return res.end("null");
    }
    const target = url.searchParams.get("url");
    if (target) {
      const pathname = target.replace(blobHost, "");
      if (blobs.has(pathname)) return res.end(JSON.stringify(describe(pathname)));
      res.statusCode = 404;
      return res.end(JSON.stringify({ error: { code: "not_found", message: "The requested blob does not exist" } }));
    }
    const names = [...blobs.keys()].filter((n) => n.startsWith(url.searchParams.get("prefix") ?? "")).sort();
    const start = Number(url.searchParams.get("cursor") ?? 0);
    const end = start + 2; // tiny pages, so paging is exercised
    res.end(JSON.stringify({ blobs: names.slice(start, end).map(describe), hasMore: end < names.length, cursor: String(end) }));
  });

  const host = await listen((req, res) => {
    const file = files.get(req.url!);
    if (!file) { res.statusCode = 404; return res.end("nope"); }
    res.writeHead(file.status ?? 200, file.headers);
    res.end(file.raw);
  });

  return {
    openaiCalls, queue, blobs, files, png, output, openaiUrl: openai.url, blobUrl: blob.url, hostUrl: host.url,
    set storeHost(host: string) { blobHost = host; },
    reset() { blobHost = STORE_HOST; openaiCalls.length = 0; queue.length = 0; blobs.clear(); files.clear(); },
    async stop() { for (const s of [openai, blob, host]) { s.server.closeAllConnections(); s.server.close(); } },
  };
}
