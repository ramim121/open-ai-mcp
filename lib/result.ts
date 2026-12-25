import type { CallToolResult } from "@modelcontextprotocol/server";
import { LIMITS } from "./config";
import { preview } from "./media";
import { estimateCost, estimateSvgCost, type ModelChoice } from "./models";
import type { ImagesResponse } from "./openai";

export type ToolResult = CallToolResult;

export function textResult(text: string): ToolResult {
  return { content: [{ type: "text", text }] };
}

export function errorResult(text: string): ToolResult {
  return { content: [{ type: "text", text: `Request failed: ${text}` }], isError: true };
}

export async function imageResult(r: {
  urls: string[];
  files: Buffer[];
  choice: ModelChoice;
  json: ImagesResponse;
  ms: number;
  includeBase64: boolean;
}): Promise<ToolResult> {
  const { urls, files, choice, json } = r;
  const facts = [choice.id, json.size, json.quality && `${json.quality} quality`, `${Math.round(r.ms / 1000)} s`];
  const svg = json.svg_usage;
  const svgCost = svg && estimateSvgCost(svg);
  const cost = estimateCost(choice.id, json.usage);
  if (cost !== undefined) facts.push(`about $${(cost + (svgCost ?? 0)).toFixed(4)}`);
  if (svg && svgCost === undefined) facts.push(`plus ${svg.total_tokens ?? "some"} text tokens on ${svg.model ?? "a text model"}`);

  const lines = [
    urls.length === 1 ? "Public URL (embed in <img src> or markdown):" : `${urls.length} public URLs:`,
    ...urls,
    facts.filter(Boolean).join(", "),
  ];
  if (choice.note) lines.push(choice.note);
  const content: ToolResult["content"] = [{ type: "text", text: lines.join("\n") }];

  // Small previews let the model see its work. The full files stay behind the URLs.
  const previews = await Promise.all(files.map((f) => preview(f, files.length === 1 ? 768 : 512)));
  for (const data of previews) if (data) content.push({ type: "image", data, mimeType: "image/webp" });

  if (r.includeBase64) {
    const encoded = files.map((f) => f.toString("base64"));
    const size = encoded.reduce((sum, b) => sum + b.length, 0);
    content.push({
      type: "text",
      text:
        size > LIMITS.inlineBase64Chars
          ? "The full file is too large to return as base64. Ask for output_format webp or jpeg, or a smaller size."
          : encoded.map((b, i) => `--- image ${i + 1} (base64) ---\n${b}`).join("\n"),
    });
  }
  return { content };
}
