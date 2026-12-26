import type { Metadata } from "next";
import { Geist, Geist_Mono, Noto_Sans_Bengali } from "next/font/google";
import Link from "next/link";
import { Mark } from "@/components/icons";
import { ThemeButton } from "@/components/theme-button";
import "./globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--font-sans" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" });
const bangla = Noto_Sans_Bengali({ subsets: ["bengali"], variable: "--font-bangla", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL("https://open-ai-mcp-blush.vercel.app"),
  title: { default: "Image MCP server for Claude", template: "%s | Image MCP server" },
  description: "Ask Claude for a picture. This server draws it with GPT Image 2.6, hosts it and sends back a link and the cost.",
};

/** Runs in <head> before the first paint, so a saved dark choice never flashes light. */
const THEME_SCRIPT = `try{if(localStorage.getItem("theme")==="dark")document.documentElement.dataset.theme="dark"}catch{}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} ${bangla.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="site-header">
          <div className="wrap">
            <Link className="brand" href="/"><Mark />Image MCP</Link>
            <nav aria-label="Main">
              <Link className="on-page" href="/#tools">Tools</Link>
              <Link className="roomy" href="/#examples">Examples</Link>
              <Link href="/#pricing">Pricing</Link>
              <Link href="/setup">Setup<span className="on-page"> guide</span></Link>
              <ThemeButton />
            </nav>
          </div>
        </header>
        <main id="main">{children}</main>
        <footer className="site-footer">
          <div className="wrap">
            <p className="brand"><Mark />Image MCP</p>
            <div>
              <p>Every picture on this site was made by this server.</p>
              <p>A personal project. Not made or endorsed by OpenAI, Anthropic or Vercel.</p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
