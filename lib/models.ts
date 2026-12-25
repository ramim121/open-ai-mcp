import { config } from "./config";

/**
 * The only file that knows model names, choices and prices.
 * When OpenAI ships or retires a model, change it here.
 * Sources (read 2026-12-25): developers.openai.com/api/docs/{models,pricing,deprecations}
 */

export const FLARE = "gpt-image-2.6-flare";
export const SUNBURST = "gpt-image-2.6-sunburst";

type ModelInfo = {
  /** Supports complexity, xhigh/max quality, SVG and GIF. */
  modern: boolean;
  /** USD per 1M tokens. */
  price: { textIn: number; imageIn: number; imageOut: number };
};

const PRICE = { textIn: 5, imageIn: 8, imageOut: 30 };

export const MODELS: Record<string, ModelInfo> = {
  [FLARE]: { modern: true, price: PRICE },
  [SUNBURST]: { modern: true, price: PRICE },
  "gpt-image-2": { modern: false, price: PRICE },
};

const ALIASES: Record<string, string> = { flare: FLARE, sunburst: SUNBURST };

/** Models OpenAI has shut down, or will. From that date we use the replacement instead of failing. */
const RETIRED: Record<string, { on: string; use: string }> = {
  "gpt-image-1": { on: "2026-12-01", use: FLARE },
  "gpt-image-1-mini": { on: "2026-12-01", use: FLARE },
  "gpt-image-1.5": { on: "2026-12-01", use: FLARE },
  "gpt-image-2": { on: "2027-02-10", use: SUNBURST },
};

export type ModelChoice = { id: string; note?: string };

export type ChoiceInput = {
  model?: string;
  quality?: string;
  prompt: string;
  task: "generate" | "edit";
};

/** Bengali block, U+0980 to U+09FF. */
export function hasBengali(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c >= 0x0980 && c <= 0x09ff) return true;
  }
  return false;
}

function resolve(requested: string, today: string): ModelChoice {
  const name = requested.trim().toLowerCase();
  const id = ALIASES[name] ?? name;
  const retired = RETIRED[id];
  if (retired && today >= retired.on) {
    return { id: retired.use, note: `${id} was retired by OpenAI on ${retired.on}, so ${retired.use} was used.` };
  }
  if (!MODELS[id]) {
    throw new Error(`Unknown model "${requested}". Use auto, ${Object.keys(MODELS).join(", ")}.`);
  }
  return { id };
}

/**
 * An explicit model wins. Otherwise:
 *  - Sunburst for edits, Bengali text and high or better quality, where detail matters
 *  - Flare for everything else, because it is faster at the same token price
 */
export function chooseModel(input: ChoiceInput, now = new Date()): ModelChoice {
  const today = now.toISOString().slice(0, 10);
  if (input.model && input.model.trim().toLowerCase() !== "auto") return resolve(input.model, today);
  const detailed =
    input.task === "edit" ||
    hasBengali(input.prompt) ||
    ["high", "xhigh", "max"].includes(input.quality ?? "");
  if (detailed) return { id: SUNBURST };
  const configured = config().defaultModel;
  return configured && configured.toLowerCase() !== "auto" ? resolve(configured, today) : { id: FLARE };
}

export type Usage = {
  input_tokens?: number;
  output_tokens?: number;
  total_tokens?: number;
  input_tokens_details?: { text_tokens?: number; image_tokens?: number };
};

/** USD per 1M tokens for text models that may write SVG files. */
const TEXT_PRICES: Record<string, { in: number; out: number }> = {
  "gpt-6-luna": { in: 0.1, out: 0.5 },
  "gpt-6.1-terra": { in: 1, out: 5 },
  "gpt-6.1-sol": { in: 2, out: 10 },
};

export type SvgUsage = { model?: string; input_tokens?: number; output_tokens?: number; total_tokens?: number };

/** Estimated USD for writing the SVG file, or undefined for a model whose price we do not know. */
export function estimateSvgCost(usage: SvgUsage): number | undefined {
  const price = TEXT_PRICES[usage.model ?? ""];
  if (!price || usage.output_tokens === undefined) return undefined;
  return ((usage.input_tokens ?? 0) * price.in + usage.output_tokens * price.out) / 1_000_000;
}

/** Estimated USD for one call, or undefined when OpenAI sent no usage. */
export function estimateCost(modelId: string, usage: Usage | undefined): number | undefined {
  const info = MODELS[modelId];
  if (!info || !usage || usage.output_tokens === undefined) return undefined;
  const imageIn = usage.input_tokens_details?.image_tokens ?? 0;
  const textIn = usage.input_tokens_details?.text_tokens ?? Math.max(0, (usage.input_tokens ?? 0) - imageIn);
  const { price } = info;
  return (textIn * price.textIn + imageIn * price.imageIn + usage.output_tokens * price.imageOut) / 1_000_000;
}
