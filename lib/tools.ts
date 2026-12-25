import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { config, LIMITS, SERVER_VERSION } from "./config";
import { fetchImage, type SourceImage } from "./fetch-image";
import { EXTENSION } from "./media";
import { chooseModel, FLARE, SUNBURST } from "./models";
import * as openai from "./openai";
import { buildOptions, FORMATS, QUALITIES, type ImageOptions } from "./options";
import { errorResult, imageResult, textResult, type ToolResult } from "./result";
import { deleteImage, listImages, saveImages } from "./storage";

/**
 * Claude keeps a connector's tool list until it reconnects, and sends arguments it does not know yet as text.
 * Accept "4" for 4 and "[...]" for a list, so new options work before the reconnect.
 */
function lenient<T extends z.ZodType>(schema: T) {
  return z.preprocess((value) => {
    if (typeof value !== "string") return value;
    try {
      return JSON.parse(value) as unknown;
    } catch {
      return value;
    }
  }, schema);
}

const prompt = z.string().trim().min(1).max(LIMITS.promptChars);

/** Options shared by generate_image and edit_image. */
const imageOptions = {
  model: z.string().max(60).optional().describe(
    `auto (default), ${FLARE} (fast, everyday) or ${SUNBURST} (fine detail, precise edits). ` +
      "auto uses Sunburst for edits, Bengali text and high or better quality, and Flare otherwise.",
  ),
  size: z.string().max(12).optional().describe(
    "auto, 1024x1024, 1536x1024, 1024x1536, or any WIDTHxHEIGHT in multiples of 16, up to 3840 a side and 3:1. " +
      "GIF defaults to 512x512. Larger sizes cost more.",
  ),
  quality: z.enum(QUALITIES).optional().describe(
    "Default medium. low for drafts, high for final art or small text. xhigh and max are slow and expensive.",
  ),
  complexity: z.enum(["low", "medium", "high"]).optional().describe(
    "How much the model plans before drawing. Leave out for the best layout; low is faster for simple images.",
  ),
  background: z.enum(["auto", "opaque", "transparent"]).optional().describe("transparent needs png, webp or svg."),
  output_format: z.enum(FORMATS).optional().describe(
    "Default png. webp or jpeg for smaller web images, svg for logos and icons, gif for a short animation.",
  ),
  output_compression: lenient(z.number().int().min(0).max(100)).optional().describe("0 to 100, for webp and jpeg only."),
  n: z.number().int().min(1).max(LIMITS.variations).optional().describe("Variations, 1 to 4. Each one is charged."),
  frame_count: lenient(z.number().int().min(2).max(16)).optional().describe("GIF only. Default 9."),
  frame_duration_ms: lenient(z.number().int().min(20).max(2000)).optional().describe("GIF only. Default 200."),
  svg_model: z.string().max(60).optional().describe("SVG only: the OpenAI text model that writes the file. Leave out unless asked."),
  include_base64: z.boolean().optional().describe(
    "Also return the full file as base64, for a sandbox that cannot open the URL. Use webp or jpeg to keep it small.",
  ),
};

type Run = { tool: "generate_image" | "edit_image"; prompt: string; model?: string; include_base64?: boolean };

/** The path both image tools share: choose, check, call OpenAI, store, reply. */
async function run(
  input: Run,
  options: ImageOptions,
  hasMask: boolean,
  call: (fields: Record<string, unknown>) => ReturnType<typeof openai.generate>,
): Promise<ToolResult> {
  const started = Date.now();
  const choice = chooseModel({
    model: input.model,
    quality: options.quality,
    prompt: input.prompt,
    task: input.tool === "edit_image" ? "edit" : "generate",
  });
  const fields: Record<string, unknown> = {
    model: choice.id,
    prompt: input.prompt,
    ...buildOptions(options, choice.id, hasMask),
  };
  if (options.output_format === "svg") {
    const author = options.svg_model ?? config().svgModel;
    if (author !== "off") fields.svg = { model: author };
  }
  const { json, files } = await call(fields);
  const generatedMs = Date.now() - started;
  const urls = await saveImages(files, input.prompt, choice.id).catch((err: unknown) => {
    throw new Error(`The image was made and charged, but could not be stored: ${message(err)}`);
  });
  const result = await imageResult({ urls, files, choice, json, ms: generatedMs, includeBase64: !!input.include_base64 });
  // No prompt or URL in the log: Vercel keeps logs, and those are private.
  console.log(JSON.stringify({ tool: input.tool, model: choice.id, images: files.length, ms: Date.now() - started, usage: json.usage }));
  return result;
}

function message(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/** Turn any thrown error into a readable tool error, so the client never sees a bare 500. */
function safely<A>(tool: string, fn: (args: A) => Promise<ToolResult>) {
  return async (args: A): Promise<ToolResult> => {
    try {
      return await fn(args);
    } catch (err) {
      console.error(JSON.stringify({ tool, error: message(err).slice(0, 300) }));
      return errorResult(message(err));
    }
  };
}

function appendFields(form: FormData, fields: Record<string, unknown>) {
  for (const [key, value] of Object.entries(fields)) {
    if (value !== null && typeof value === "object") {
      for (const [inner, v] of Object.entries(value)) form.append(`${key}[${inner}]`, String(v));
    } else form.append(key, String(value));
  }
}

function asFile(image: SourceImage, name: string): File {
  return new File([new Uint8Array(image.buf)], `${name}.${EXTENSION[image.type]}`, { type: image.type });
}

async function fetchSources(urls: string[]): Promise<SourceImage[]> {
  const images = await Promise.all(urls.map((u) => fetchImage(u)));
  const total = images.reduce((sum, i) => sum + i.buf.length, 0);
  if (total > LIMITS.sourceBytesTotal) {
    throw new Error(`The source images add up to more than ${LIMITS.sourceBytesTotal / 1024 / 1024} MB. Use fewer or smaller ones.`);
  }
  return images;
}

export function registerTools(server: McpServer) {
  server.registerTool(
    "generate_image",
    {
      title: "Generate image",
      description:
        "Create an image from a text prompt with OpenAI and return a PUBLIC URL to embed in pages, slides or markdown, " +
        "plus a small preview and the estimated cost. Describe subject, style, lighting and composition in the prompt. " +
        "Every call costs money: draft at low quality, then make the final once.",
      inputSchema: z.object({ prompt: prompt.describe("What to draw, in detail."), ...imageOptions }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    safely("generate_image", ({ prompt, model, include_base64, ...options }) =>
      run({ tool: "generate_image", prompt, model, include_base64 }, options, false, openai.generate),
    ),
  );

  server.registerTool(
    "edit_image",
    {
      title: "Edit image",
      description:
        "Change an image, or combine up to 16 images, with a text instruction, and return a new PUBLIC URL. " +
        "The first image is the one to change; the others are references for style, people or products. " +
        "Works on any public image URL, including ones from generate_image and list_images. The original is kept.",
      inputSchema: z.object({
        prompt: prompt.describe("What to change, and what to keep as it is."),
        image_url: z.url().optional().describe("Public URL of the image to change."),
        reference_image_urls: lenient(z.array(z.url()).max(LIMITS.editImages - 1)).optional()
          .describe("More images to use as references."),
        mask_url: z.url().optional()
          .describe("PNG the same size as the first image. Its transparent area marks what to change."),
        ...imageOptions,
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
    },
    safely("edit_image", ({ prompt, image_url, reference_image_urls, mask_url, model, include_base64, ...options }) => {
      const urls = [...(image_url ? [image_url] : []), ...(reference_image_urls ?? [])];
      if (!urls.length) throw new Error("Give image_url, the public URL of the image to change.");
      return run({ tool: "edit_image", prompt, model, include_base64 }, options, !!mask_url, async (fields) => {
        const [images, mask] = await Promise.all([fetchSources(urls), mask_url ? fetchImage(mask_url) : undefined]);
        if (mask && mask.type !== "image/png") throw new Error("The mask must be a PNG with a transparent area.");
        const form = new FormData();
        appendFields(form, fields);
        images.forEach((img, i) => form.append("image[]", asFile(img, `image-${i + 1}`)));
        if (mask) form.append("mask", asFile(mask, "mask"));
        return openai.edit(form);
      });
    }),
  );

  server.registerTool(
    "list_images",
    {
      title: "List images",
      description: "List images this server has made, newest first, with their public URLs. Free. Use it to find and reuse past work.",
      inputSchema: z.object({
        search: z.string().max(100).optional().describe("Words from the start of the prompt, a model name, a date such as 2026-12, or a file type."),
        limit: z.number().int().min(1).max(100).optional().describe("Default 20."),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    safely("list_images", async ({ search, limit }) => {
      const { total, images } = await listImages(limit ?? 20, search);
      if (!total) return textResult(search ? `No images match "${search}".` : "No images yet.");
      const lines = images.map(
        (i) => `${i.createdAt.toISOString().slice(0, 16).replace("T", " ")} UTC, ${Math.max(1, Math.round(i.bytes / 1024))} KB\n${i.url}`,
      );
      return textResult(`${images.length} of ${total} images, newest first:\n\n${lines.join("\n\n")}`);
    }),
  );

  server.registerTool(
    "delete_image",
    {
      title: "Delete images",
      description:
        "Permanently delete images this server made, by URL. This cannot be undone, and pages that use the URL will break. " +
        "Only call it when the user asked for these images to be deleted.",
      inputSchema: z.object({
        image_urls: z.array(z.url()).min(1).max(LIMITS.deletePerCall).describe("URLs from list_images or generate_image."),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    safely("delete_image", async ({ image_urls }) => {
      const results = await Promise.allSettled(image_urls.map(deleteImage));
      const lines = results.map((r, i) =>
        r.status === "fulfilled" ? `Deleted: ${image_urls[i]}` : `Not deleted: ${image_urls[i]} (${message(r.reason)})`,
      );
      const result = textResult(lines.join("\n"));
      return results.some((r) => r.status === "fulfilled") ? result : { ...result, isError: true };
    }),
  );

  server.registerTool(
    "server_status",
    {
      title: "Server status",
      description: "Check that the OpenAI key, the image models and the image storage work. Free: makes no image. Use it when something fails.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    safely("server_status", async () => {
      const [flare, sunburst, storage] = await Promise.all([
        openai.modelAvailable(FLARE),
        openai.modelAvailable(SUNBURST),
        listImages(1).then((l) => ({ ok: true, detail: `${l.total} images` }), (e: unknown) => ({ ok: false, detail: message(e) })),
      ]);
      const line = (name: string, s: { ok: boolean; detail?: string }) =>
        `${name}: ${s.ok ? "working" : "NOT working"}${s.detail ? ` (${s.detail})` : ""}`;
      return textResult(
        [
          `Version: ${SERVER_VERSION}`,
          line(FLARE, flare),
          line(SUNBURST, sunburst),
          line("Image storage", storage),
          `Everyday model: ${chooseModel({ prompt: "", task: "generate" }).id}`,
        ].join("\n"),
      );
    }),
  );
}
