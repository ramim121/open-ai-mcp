import { CopyButton } from "./copy-button";

export function Code({ title, children }: { title: string; children: string }) {
  return (
    <div className="code">
      <div className="code-bar"><span>{title}</span><CopyButton text={children} what={title.toLowerCase()} /></div>
      <pre><code>{children}</code></pre>
    </div>
  );
}
