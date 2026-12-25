import type { Metadata, Viewport } from "next";
import { Anek_Bangla, Anybody, Instrument_Sans, Martian_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const display = Anybody({ subsets: ["latin"], axes: ["wdth"], variable: "--font-display" });
const body = Instrument_Sans({ subsets: ["latin"], variable: "--font-body" });
const mono = Martian_Mono({ subsets: ["latin"], axes: ["wdth"], variable: "--font-mono" });
const bangla = Anek_Bangla({ subsets: ["bengali"], weight: "400", variable: "--font-bangla", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL("https://open-ai-mcp-blush.vercel.app"),
  title: { default: "Image MCP server for Claude", template: "%s | Image MCP server" },
  description: "Ask Claude for a picture. This server draws it with GPT Image 2.6, hosts it and sends back a link and the cost.",
};

export const viewport: Viewport = { themeColor: "#0c3b44" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable} ${bangla.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="top">
          <Link className="mark" href="/">Image MCP</Link>
          <nav aria-label="Main">
            <Link href="/#gallery">Gallery</Link>
            <Link href="/#prices">Prices</Link>
            <Link href="/setup">Setup guide</Link>
          </nav>
        </header>
        <main id="main">{children}</main>
        <footer className="foot">
          <p>Every picture on this site was made by this server, with the prompt shown beside it.</p>
          <p>A personal project. Not made or endorsed by OpenAI, Anthropic or Vercel.</p>
        </footer>
      </body>
    </html>
  );
}
