import Image from "next/image";
import type { Example } from "@/lib/showcase";

export const cents = (usd: number) => `$${usd.toFixed(usd < 0.1 ? 3 : 2)}`;

/** next/image resizes PNG files. SVG and GIF go out as they are, because resizing would flatten them. */
export function Picture({ example, sizes, priority = false }: { example: Example; sizes: string; priority?: boolean }) {
  const { url, alt, width, height } = example;
  if (/\.(svg|gif)$/.test(url)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={alt} width={width} height={height} loading="lazy" decoding="async" />;
  }
  return <Image src={url} alt={alt} width={width} height={height} sizes={sizes} preload={priority} />;
}

/** What the server reported for one image, set like a till receipt. */
export function Receipt({ example, children }: { example: Example; children?: React.ReactNode }) {
  const quality = { low: "Low", medium: "Medium", high: "High", xhigh: "Extra high", max: "Max" }[example.quality];
  return (
    <dl className="receipt">
      {children}
      <div><dt>Model</dt><dd>{example.model}</dd></div>
      <div><dt>Quality</dt><dd>{quality}</dd></div>
      <div><dt>Time</dt><dd>{example.seconds} s</dd></div>
      <div className="total"><dt>Cost</dt><dd>{cents(example.cost)}</dd></div>
    </dl>
  );
}

export function Prompt({ example, open = false }: { example: Example; open?: boolean }) {
  return (
    <details className="prompt" open={open}>
      <summary>The prompt</summary>
      <p>{example.prompt}</p>
    </details>
  );
}
