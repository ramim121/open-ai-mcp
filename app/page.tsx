import { SERVER_VERSION } from "@/lib/config";

export default function Home() {
  return (
    <main style={{ fontFamily: "system-ui", maxWidth: "40rem", margin: "4rem auto", padding: "0 1rem", lineHeight: 1.6 }}>
      <h1>OpenAI image MCP server</h1>
      <p>
        Version {SERVER_VERSION}. The MCP endpoint is <code>/api/mcp</code> and needs the shared secret. To see whether
        the server is up, open <a href="/api/health">/api/health</a>.
      </p>
    </main>
  );
}
