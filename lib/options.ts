import { MODELS } from "./models";

export const FORMATS = ["png", "webp", "jpeg", "svg", "gif"] as const;
export type Format = (typeof FORMATS)[number];

export const QUALITIES = ["low", "medium", "high", "xhigh", "max", "auto"] as const;

export type ImageOptions = {
  size?: string;
  quality?: string;
  complexity?: string;
  background?: string;
  output_format?: Format;
  output_compression?: number;
  n?: number;
  frame_count?: number;
  frame_duration_ms?: number;
  svg_model?: string;
};

const DEFAULT_QUALITY = "medium";
/** OpenAI lays GIF frames out on one sheet, and larger sizes are often refused. */
const DEFAULT_GIF_SIZE = "512x512";

function checkSize(size: string, format: Format): void {
  if (size === "auto") return;
  const match = /^(\d{2,4})x(\d{2,4})$/.exec(size);
  if (!match) throw new Error(`Size "${size}" is not valid. Use auto or WIDTHxHEIGHT, such as 1024x1024.`);
  const w = Number(match[1]);
  const h = Number(match[2]);
  if (w % 16 || h % 16) throw new Error(`Size ${size}: width and height must both be multiples of 16.`);
  if (Math.max(w, h) > 3840) throw new Error(`Size ${size}: the longest side can be at most 3840.`);
  if (Math.max(w, h) / Math.min(w, h) > 3) throw new Error(`Size ${size}: the shape can be at most 3:1 or 1:3.`);
  if (format === "gif") return; // GIF has its own smaller limits, which OpenAI checks.
  const pixels = w * h;
  if (pixels < 655_360 || pixels > 8_294_400) {
    throw new Error(`Size ${size}: the total must be between 655,360 and 8,294,400 pixels, such as 1024x1024.`);
  }
}

/**
 * Check option combinations before spending money, and return the fields to send to OpenAI.
 * Throws an Error with a message the caller can act on.
 */
export function buildOptions(o: ImageOptions, modelId: string, hasMask = false): Record<string, unknown> {
  const format = o.output_format ?? "png";
  const modern = MODELS[modelId]?.modern ?? false;
  const quality = o.quality ?? DEFAULT_QUALITY;
  const size = o.size ?? (format === "gif" ? DEFAULT_GIF_SIZE : undefined);

  if (!modern && (o.complexity || ["svg", "gif"].includes(format) || ["xhigh", "max"].includes(quality))) {
    throw new Error(`${modelId} does not support SVG, GIF, complexity, or xhigh and max quality. Leave model on auto.`);
  }
  if (!modern && o.background === "transparent") {
    throw new Error(`${modelId} does not support a transparent background. Leave model on auto.`);
  }
  if (o.background === "transparent" && format === "jpeg") {
    throw new Error("JPEG cannot be transparent. Use output_format png or webp.");
  }
  if (o.output_compression !== undefined && format !== "webp" && format !== "jpeg") {
    throw new Error("output_compression only works with output_format webp or jpeg.");
  }
  if (format === "svg" && (o.n ?? 1) > 1) throw new Error("SVG output makes one image per request. Use n=1.");
  if (format === "gif" && hasMask) throw new Error("A mask cannot be used with GIF output.");
  if (format !== "gif" && (o.frame_count !== undefined || o.frame_duration_ms !== undefined)) {
    throw new Error("frame_count and frame_duration_ms only work with output_format gif.");
  }
  if (format !== "svg" && o.svg_model) throw new Error("svg_model only works with output_format svg.");
  if (size) checkSize(size, format);

  const fields: Record<string, unknown> = { quality, output_format: format, n: o.n ?? 1 };
  if (size) fields.size = size;
  if (o.complexity) fields.complexity = o.complexity;
  // Without this, SVG files can come back with a solid black background.
  const background = o.background ?? (format === "svg" ? "transparent" : undefined);
  if (background) fields.background = background;
  if (o.output_compression !== undefined) fields.output_compression = o.output_compression;
  if (o.frame_count !== undefined) fields.frame_count = o.frame_count;
  if (o.frame_duration_ms !== undefined) fields.frame_duration_ms = o.frame_duration_ms;
  return fields;
}
