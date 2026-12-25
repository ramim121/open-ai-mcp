import { config } from "./config";
import type { Usage } from "./models";

export type ImagesResponse = {
  data?: Array<{ b64_json?: string }>;
  usage?: Usage;
  svg_usage?: { model?: string; total_tokens?: number };
  model?: string;
  size?: string;
  quality?: string;
};

type ErrorBody = { error?: { message?: string; code?: string | null; type?: string; param?: string | null } };

const MAX_ATTEMPTS = 3;

/** Never reached OpenAI, so nothing was charged and a retry is safe. */
const NOT_SENT = new Set(["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "UND_ERR_CONNECT_TIMEOUT"]);

function hint(status: number, body: ErrorBody): string {
  const { code, message = "" } = body.error ?? {};
  if (status === 401) return " Check OPENAI_API_KEY in the Vercel project settings.";
  if (code === "insufficient_quota" || code === "billing_hard_limit_reached") {
    return " The OpenAI account is out of credit or over its spend limit.";
  }
  if (code === "moderation_blocked") return " OpenAI's safety system refused this request. Reword the prompt.";
  if (/verif/i.test(message) && status === 403) return " Verify the organization in the OpenAI platform settings.";
  if (/svg\.model/.test(message)) return " Pass svg_model with an OpenAI text model, or set OPENAI_SVG_MODEL on the server.";
  if (/sheet fits/i.test(message)) return " Use a smaller size, such as 512x512, or fewer frames.";
  return "";
}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const abort = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener("abort", abort); resolve(); }, ms);
    signal.addEventListener("abort", abort, { once: true });
  });

/** 429 and 5xx answers are not billed, so retry them. A timeout may be billed, so never retry it. */
async function request(path: string, init: RequestInit, timeoutMs = config().openaiTimeoutMs): Promise<Response> {
  const { openaiKey, openaiBaseUrl } = config();
  if (!openaiKey) throw new Error("OPENAI_API_KEY is not set on the server.");
  const signal = AbortSignal.timeout(timeoutMs);
  const headers = { ...init.headers, Authorization: `Bearer ${openaiKey}` };
  try {
    for (let attempt = 1; ; attempt++) {
      let wait = 500 * 2 ** attempt * (0.75 + Math.random() / 2);
      try {
        const res = await fetch(openaiBaseUrl + path, { ...init, headers, signal });
        if (res.ok) return res;
        const body = (await res.json().catch(() => ({}))) as ErrorBody;
        const outOfCredit = body.error?.code === "insufficient_quota";
        const retryable = (res.status === 429 && !outOfCredit) || res.status >= 500;
        if (!retryable || attempt >= MAX_ATTEMPTS) {
          const id = res.headers.get("x-request-id");
          throw new Error(
            `OpenAI answered ${res.status}: ${body.error?.message ?? "no details given"}` +
              hint(res.status, body) + (id ? ` (request ${id})` : ""),
          );
        }
        const after = Number(res.headers.get("retry-after"));
        if (after > 0) wait = Math.min(after * 1000, 30_000);
      } catch (err) {
        const cause = (err as { cause?: { code?: string } }).cause?.code;
        if (!cause || !NOT_SENT.has(cause) || attempt >= MAX_ATTEMPTS) {
          throw cause ? new Error(`Could not reach OpenAI (${cause}).`) : err;
        }
      }
      await sleep(wait, signal);
    }
  } catch (err) {
    if (signal.aborted) {
      throw new Error(
        `OpenAI did not finish within ${Math.round(timeoutMs / 1000)} seconds. ` +
          "Try a lower quality or complexity, a smaller size, or fewer variations.",
      );
    }
    throw err;
  }
}

async function images(path: string, init: RequestInit): Promise<{ json: ImagesResponse; files: Buffer[] }> {
  const json = (await (await request(path, init)).json()) as ImagesResponse;
  const files = (json.data ?? []).flatMap((d) => (d.b64_json ? [Buffer.from(d.b64_json, "base64")] : []));
  if (!files.length) throw new Error("OpenAI returned no image data.");
  return { json, files };
}

export function generate(fields: Record<string, unknown>) {
  return images("/images/generations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(fields),
  });
}

export function edit(form: FormData) {
  return images("/images/edits", { method: "POST", body: form });
}

/** Free check that the key can see a model. */
export async function modelAvailable(id: string): Promise<{ ok: boolean; detail?: string }> {
  try {
    await request(`/models/${encodeURIComponent(id)}`, { method: "GET" }, 15_000);
    return { ok: true };
  } catch (err) {
    return { ok: false, detail: err instanceof Error ? err.message : String(err) };
  }
}
