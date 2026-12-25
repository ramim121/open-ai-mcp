import sharp from "sharp";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as health } from "@/app/api/health/route";
import { GET, POST } from "@/app/api/mcp/route";
import { SHOWCASE_URLS } from "@/lib/showcase";
import { makePng, startMocks, type Mock } from "./mock-services";

const SECRET = "test-secret";
const URL_BASE = "https://example.test/api/mcp";
let mock: Mock;

beforeAll(async () => {
  mock = await startMocks();
});
afterAll(() => mock.stop());
afterEach(() => {
  mock.reset();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function env(extra: Record<string, string> = {}) {
  const all = {
    OPENAI_API_KEY: "sk-test", MCP_SECRET: SECRET, OPENAI_BASE_URL: mock.openaiUrl,
    BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_teststore_x", VERCEL_BLOB_API_URL: mock.blobUrl, VERCEL_BLOB_RETRIES: "0",
    ALLOW_PRIVATE_IMAGE_HOSTS: "true", ...extra,
  };
  for (const [k, v] of Object.entries(all)) vi.stubEnv(k, v);
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
}

async function rpc(method: string, params: object = {}, url = `${URL_BASE}?k=${SECRET}`, headers: Record<string, string> = {}) {
  const res = await POST(new Request(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json", Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": "2025-06-18", ...headers,
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  }));
  const text = await res.text();
  const data = text.startsWith("{") ? text : /^data: (.+)$/m.exec(text)?.[1];
  return { status: res.status, json: data ? JSON.parse(data) : undefined, bytes: text.length };
}

type Content = { type: string; text?: string; data?: string; mimeType?: string };
async function call(name: string, args: object = {}) {
  const { json, bytes } = await rpc("tools/call", { name, arguments: args });
  const content = (json.result?.content ?? []) as Content[];
  return { text: content[0]?.text ?? JSON.stringify(json), content, isError: !!json.result?.isError || !!json.error, bytes };
}

describe("access", () => {
  it("refuses a missing or wrong secret, and everything when none is configured", async () => {
    env();
    expect((await rpc("tools/list", {}, URL_BASE)).status).toBe(401);
    expect((await rpc("tools/list", {}, `${URL_BASE}?k=wrong`)).status).toBe(401);
    expect((await GET(new Request(URL_BASE))).status).toBe(401);
    vi.stubEnv("MCP_SECRET", "");
    expect((await rpc("tools/list", {}, `${URL_BASE}?k=`)).status).toBe(401);
  });

  it("accepts the secret in the URL or as a bearer token", async () => {
    env();
    expect((await rpc("tools/list")).status).toBe(200);
    expect((await rpc("tools/list", {}, URL_BASE, { Authorization: `Bearer ${SECRET}` })).status).toBe(200);
  });
});

describe("protocol", () => {
  it.each(["2025-03-26", "2025-06-18", "2025-11-25"])("initializes for clients on %s", async (protocolVersion) => {
    env();
    const { json } = await rpc("initialize", { protocolVersion, capabilities: {}, clientInfo: { name: "t", version: "1" } },
      undefined, { "MCP-Protocol-Version": protocolVersion });
    expect(json.result.protocolVersion).toBe(protocolVersion);
    expect(json.result.serverInfo.name).toBe("openai-image-remote-mcp");
  });

  it("lists the tools, and keeps the two original names with their original arguments", async () => {
    env();
    const { json } = await rpc("tools/list");
    const tools = Object.fromEntries(json.result.tools.map((t: { name: string }) => [t.name, t]));
    expect(Object.keys(tools).sort()).toEqual(["delete_image", "edit_image", "generate_image", "list_images", "server_status"]);
    expect(Object.keys(tools.generate_image.inputSchema.properties)).toEqual(
      expect.arrayContaining(["prompt", "size", "quality", "n", "model", "include_base64"]));
    expect(Object.keys(tools.edit_image.inputSchema.properties)).toEqual(
      expect.arrayContaining(["image_url", "prompt", "mask_url", "size", "quality", "model", "include_base64"]));
    expect(tools.generate_image.inputSchema.properties.frame_count).toMatchObject({ type: "integer", minimum: 2, maximum: 16 });
    expect(tools.edit_image.inputSchema.properties.reference_image_urls).toMatchObject({ type: "array" });
    expect(tools.delete_image.annotations.destructiveHint).toBe(true);
  });
});

describe("generate_image", () => {
  it("sends the right request, stores the file and replies with a URL, a cost and a small preview", async () => {
    env();
    const r = await call("generate_image", { prompt: "a red fox" });
    expect(r.isError).toBe(false);
    const sent = JSON.parse(mock.openaiCalls[0]!.body.toString());
    expect(sent).toEqual({ model: "gpt-image-2.6-flare", prompt: "a red fox", quality: "medium", output_format: "png", n: 1 });
    expect(mock.openaiCalls[0]!.headers.authorization).toBe("Bearer sk-test");
    expect(r.text).toMatch(/https:\/\/teststore\.public\.blob\.vercel-storage\.com\/images\/.*-red-fox-r0\.png/);
    expect(r.text).toContain("about $0.0305");
    expect(r.content[1]).toMatchObject({ type: "image", mimeType: "image/webp" });
    const stored = [...mock.blobs.values()][0]!;
    expect(stored.type).toBe("image/png");
    expect(stored.body.equals(mock.png)).toBe(true);
  });

  it.each([["webp", "image/webp"], ["jpeg", "image/jpeg"], ["svg", "image/svg+xml"], ["gif", "image/gif"]])(
    "stores %s with its real type", async (output_format, type) => {
      env();
      const r = await call("generate_image", { prompt: "logo", output_format });
      expect(r.isError).toBe(false);
      expect([...mock.blobs.values()][0]!.type).toBe(type);
      expect(r.content[1]?.mimeType).toBe("image/webp");
    });

  it("returns every variation", async () => {
    env();
    const r = await call("generate_image", { prompt: "x", n: 3 });
    expect(mock.blobs.size).toBe(3);
    expect(r.content.filter((c) => c.type === "image")).toHaveLength(3);
  });

  it("keeps large files out of the reply", async () => {
    env();
    const noise = Buffer.from(Array.from({ length: 1200 * 1200 * 3 }, () => Math.floor(Math.random() * 256)));
    const big = await sharp(noise, { raw: { width: 1200, height: 1200, channels: 3 } }).png().toBuffer();
    const small = mock.output.png!;
    mock.output.png = big;
    const r = await call("generate_image", { prompt: "x", include_base64: true });
    mock.output.png = small;
    expect(big.length).toBeGreaterThan(4_000_000);
    expect(r.bytes).toBeLessThan(1_000_000);
    expect(r.content.at(-1)!.text).toContain("too large");
  });

  it("returns the exact file as base64 when asked", async () => {
    env();
    const r = await call("generate_image", { prompt: "x", include_base64: true });
    expect(r.content.at(-1)!.text).toContain(mock.png.toString("base64"));
  });

  it("still works for a client that asks for the retired model", async () => {
    env();
    const r = await call("generate_image", { prompt: "x", model: "gpt-image-1.5" });
    expect(r.isError).toBe(false);
    expect(r.text).toContain("retired");
  });

  it.each([
    ["", { model: "gpt-6-luna" }],
    ["other", { model: "other" }],
    ["off", undefined],
  ])("asks for a transparent SVG and names its author model (%s)", async (setting, svg) => {
    env({ OPENAI_SVG_MODEL: setting });
    const r = await call("generate_image", { prompt: "x", output_format: "svg" });
    const sent = JSON.parse(mock.openaiCalls[0]!.body.toString());
    expect(sent.svg).toEqual(svg);
    expect(sent.background).toBe("transparent");
    expect(r.text).toContain("about $0.0310"); // 0.0305 for the image and 0.0005 for the text model
  });

  it("accepts numbers and lists sent as text by a client with an old tool list", async () => {
    env();
    const gif = { prompt: "x", output_format: "gif" };
    expect((await call("generate_image", { ...gif, frame_count: "4" })).isError).toBe(false);
    expect(JSON.parse(mock.openaiCalls[0]!.body.toString()).frame_count).toBe(4);
    expect((await call("generate_image", { ...gif, frame_count: "99" })).isError).toBe(true);
    mock.files.set("/a", { raw: mock.png });
    const url = `${mock.hostUrl}/a`;
    const r = await call("edit_image", { image_url: url, reference_image_urls: JSON.stringify([url, url]), prompt: "x" });
    expect(r.isError).toBe(false);
    expect(mock.openaiCalls[1]!.body.toString("latin1").split('name="image[]"')).toHaveLength(4);
  });

  it("refuses a bad request without calling OpenAI", async () => {
    env();
    expect((await call("generate_image", { prompt: "x", size: "100x100" })).isError).toBe(true);
    expect((await call("generate_image", { prompt: "  " })).isError).toBe(true);
    expect(mock.openaiCalls).toHaveLength(0);
  });
});

describe("when OpenAI fails", () => {
  it("retries a rate limit and a server error, then succeeds", async () => {
    env();
    mock.queue.push({ status: 429, headers: { "retry-after": "0.01" } }, { status: 503, headers: { "retry-after": "0.01" } });
    expect((await call("generate_image", { prompt: "x" })).isError).toBe(false);
    expect(mock.openaiCalls).toHaveLength(3);
  });

  it.each([
    [{ status: 429, body: { error: { code: "insufficient_quota", message: "quota" } } }, "out of credit"],
    [{ status: 401, body: { error: { message: "bad key" } } }, "Check OPENAI_API_KEY"],
    [{ status: 400, body: { error: { code: "moderation_blocked", message: "no" } } }, "Reword the prompt"],
    [{ status: 400, body: { error: { message: "SVG generation requires 'svg.model'." } } }, "as svg_model"],
  ])("explains %o and does not retry", async (answer, expected) => {
    env();
    mock.queue.push(answer);
    const r = await call("generate_image", { prompt: "x" });
    expect(r.isError).toBe(true);
    expect(r.text).toContain(expected);
    expect(r.text).toContain("req_test");
    expect(mock.openaiCalls).toHaveLength(1);
  });

  it("stops at the time limit and never repeats a request that may be charged", async () => {
    env({ OPENAI_TIMEOUT_MS: "150" });
    mock.queue.push({ delayMs: 600 });
    const r = await call("generate_image", { prompt: "x" });
    expect(r.text).toContain("did not finish");
    expect(mock.openaiCalls).toHaveLength(1);
  });

  it("reports a missing key", async () => {
    env({ OPENAI_API_KEY: "" });
    expect((await call("generate_image", { prompt: "x" })).text).toContain("OPENAI_API_KEY is not set");
  });
});

describe("edit_image", () => {
  const source = (path: string, raw: Buffer, headers = {}) => {
    mock.files.set(path, { raw, headers });
    return mock.hostUrl + path;
  };

  it("sends every image, in order and with its real type, plus the mask", async () => {
    env();
    const image_url = source("/a", mock.output.jpeg!);
    const reference_image_urls = [source("/b", mock.output.webp!), source("/c", mock.output.svg!)];
    const mask_url = source("/m", await makePng());
    const r = await call("edit_image", { image_url, reference_image_urls, mask_url, prompt: "make it blue" });
    expect(r.isError).toBe(false);
    const req = mock.openaiCalls[0]!;
    expect(req.path).toBe("/images/edits");
    const form = await new Response(new Uint8Array(req.body), { headers: { "content-type": req.headers["content-type"]! } }).formData();
    expect(form.getAll("image[]").map((f) => (f as File).type)).toEqual(["image/jpeg", "image/webp", "image/png"]);
    expect((form.get("mask") as File).type).toBe("image/png");
    expect(form.get("model")).toBe("gpt-image-2.6-sunburst");
    expect(form.get("prompt")).toBe("make it blue");
  });

  it("follows a redirect", async () => {
    env();
    mock.files.set("/old", { status: 302, headers: { location: "/new" } });
    source("/new", mock.png);
    expect((await call("edit_image", { image_url: `${mock.hostUrl}/old`, prompt: "x" })).isError).toBe(false);
  });

  it.each([
    ["a missing file", () => `${mock.hostUrl}/none`, "HTTP 404"],
    ["a web page", () => source("/page", Buffer.from("<html></html>")), "did not return a PNG"],
    ["a huge file", () => source("/huge", Buffer.alloc(21 * 1024 * 1024)), "larger than 20 MB"],
    ["another protocol", () => "file:///etc/passwd", "only http and https"],
  ])("explains %s without calling OpenAI", async (_n, url, expected) => {
    env();
    const r = await call("edit_image", { image_url: url(), prompt: "x" });
    expect(r.isError).toBe(true);
    expect(r.text).toContain(expected);
    expect(mock.openaiCalls).toHaveLength(0);
  });

  it.each(["http://127.0.0.1/x.png", "http://[::1]/x.png", "http://169.254.169.254/latest/meta-data", "http://localhost/x.png", "http://2130706433/"])(
    "never fetches the private address %s", async (image_url) => {
      env({ ALLOW_PRIVATE_IMAGE_HOSTS: "" });
      expect((await call("edit_image", { image_url, prompt: "x" })).text).toContain("private address");
    });

  it("ignores ALLOW_PRIVATE_IMAGE_HOSTS on Vercel", async () => {
    env({ VERCEL: "1" });
    expect((await call("edit_image", { image_url: source("/a", mock.png), prompt: "x" })).text).toContain("private address");
  });

  it("asks for an image when none is given", async () => {
    env();
    expect((await call("edit_image", { prompt: "x" })).text).toContain("Give image_url");
  });
});

describe("library", () => {
  it("lists newest first across pages, searches, and deletes only its own images", async () => {
    env();
    for (const prompt of ["first cat", "second dog", "third cat"]) await call("generate_image", { prompt });
    mock.blobs.set("private/other.txt", { body: Buffer.from("x"), type: "text/plain", uploadedAt: new Date().toISOString() });

    const all = await call("list_images");
    expect(all.text).toContain("3 of 3 images");
    expect(all.text.indexOf("third-cat")).toBeLessThan(all.text.indexOf("first-cat"));
    expect((await call("list_images", { search: "cat" })).text).toContain("2 of 2");
    expect((await call("list_images", { search: "zebra" })).text).toContain("No images match");

    const base = "https://teststore.public.blob.vercel-storage.com/";
    const url = /https\S+second\S+/.exec(all.text)![0];
    const removed = await call("delete_image", { image_urls: [url, `${base}private/other.txt`, `${base}images/none.png`] });
    expect(removed.text).toContain(`Deleted: ${url}`);
    expect(removed.text.match(/Not deleted/g)).toHaveLength(2);
    expect(mock.blobs.has("private/other.txt")).toBe(true);
    expect((await call("list_images")).text).toContain("2 of 2");

    const foreign = await call("delete_image", { image_urls: ["https://else.where/images/x.png"] });
    expect(foreign.isError).toBe(true);
  });
});

it("never deletes an image that the landing page shows", async () => {
  env();
  const url = [...SHOWCASE_URLS][0]!;
  const path = new URL(url).pathname.slice(1);
  mock.blobs.set(path, { body: mock.png, type: "image/png", uploadedAt: new Date().toISOString() });
  mock.storeHost = `${new URL(url).origin}/`;
  const r = await call("delete_image", { image_urls: [url] });
  expect(r.text).toContain("shown on the landing page");
  expect(mock.blobs.has(path)).toBe(true);
});

describe("status", () => {
  it("checks the models and storage without making an image", async () => {
    env();
    mock.queue.push({ status: 404, body: { error: { message: "no such model" } } });
    const r = await call("server_status");
    expect(r.text).toMatch(/NOT working .*no such model/);
    expect(r.text).toContain("Image storage: working");
    expect(mock.openaiCalls.every((c) => c.path.startsWith("/models/"))).toBe(true);
  });

  it("health is public but shows settings only with the secret, and never their values", async () => {
    env();
    expect(await health(new Request("https://x.test/api/health")).json()).toEqual({ status: "ok", version: "2.0.1" });
    const text = await health(new Request(`https://x.test/api/health?k=${SECRET}`)).text();
    expect(JSON.parse(text).configured).toEqual({ openaiKey: true, blobStorage: true });
    expect(text).not.toContain("sk-test");
  });
});
