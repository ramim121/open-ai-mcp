import Image from "next/image";
import type { Example } from "@/lib/showcase";
import { CopyButton } from "./copy-button";

export const cents = (usd: number) => `$${usd.toFixed(usd < 0.1 ? 3 : 2)}`;

export const QUALITY = { low: "Low", medium: "Medium", high: "High", xhigh: "Extra high", max: "Max" } as const;

/** next/image resizes PNG files. SVG and GIF go out as they are, because resizing would flatten them. */
export function Picture({ example, sizes, priority = false }: { example: Example; sizes: string; priority?: boolean }) {
  const { url, alt, width, height } = example;
  if (/\.(svg|gif)$/.test(url)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={alt} width={width} height={height} loading="lazy" decoding="async" />;
  }
  return <Image src={url} alt={alt} width={width} height={height} sizes={sizes} preload={priority} />;
}

/** What the server reported for one image. */
export function Facts({ example }: { example: Example }) {
  return (
    <dl className="facts">
      <div><dt>Model</dt><dd>{example.model}</dd></div>
      <div><dt>Quality</dt><dd>{QUALITY[example.quality]}</dd></div>
      <div><dt>Time</dt><dd>{example.seconds} s</dd></div>
      <div><dt>Cost</dt><dd>{cents(example.cost)}</dd></div>
    </dl>
  );
}

export function Prompt({ example, label = "Prompt", open = false }: { example: Example; label?: string; open?: boolean }) {
  return (
    <details className="prompt" open={open}>
      <summary>{label}</summary>
      <div>
        <p>{example.prompt}</p>
        <CopyButton text={example.prompt} what="prompt" />
      </div>
    </details>
  );
}
