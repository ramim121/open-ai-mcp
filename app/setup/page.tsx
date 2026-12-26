import type { ReactNode } from "react";
import type { Metadata } from "next";
import { Code } from "@/components/code";

export const metadata: Metadata = {
  title: "Setup guide",
  description: "Put the image server on Vercel, connect it to Claude and make a first picture. Works from a phone.",
};

const ERRORS = [
  ["Claude can’t connect, or the server answers Unauthorized", "The secret in the address and MCP_SECRET in Vercel are different, or you didn’t redeploy after adding it. Check for a missing character or a space at the end."],
  ["OPENAI_API_KEY is not set on the server", "Add the key in Vercel for the Production environment, then redeploy."],
  ["The OpenAI account is out of credit", "Add credit or raise the spend limit in your OpenAI billing settings."],
  ["No blob credentials found", "The Blob store isn’t connected to this project. Open the store in Vercel, connect the project and redeploy."],
  ["The image was made and charged, but could not be stored", "The Blob store is probably private or full. The server needs a public store, and the type can’t be changed later, so create a new one."],
  ["OpenAI did not finish within 270 seconds", "Use a lower quality, a smaller size or fewer variations. The server doesn’t retry this one, because OpenAI may have charged for it."],
  ["Claude doesn’t show the newer tools", "Start a new chat. If they are still missing, remove the connector and add it again with the same address."],
] as const;

const SETTINGS = [
  ["OPENAI_IMAGE_MODEL", "The everyday model. Normally Flare."],
  ["OPENAI_SVG_MODEL", "The text model that writes SVG files. Normally gpt-6-luna."],
  ["OPENAI_TIMEOUT_MS", "How long to wait for OpenAI. Normally 270000, which is four and a half minutes."],
] as const;

const STEPS = [
  ["openai-key", "Get an OpenAI key"],
  ["secret", "Make a secret"],
  ["import", "Import the project into Vercel"],
  ["storage", "Add storage for the pictures"],
  ["variables", "Add the key and the secret"],
  ["connect", "Connect it to Claude"],
  ["first-picture", "Make a first picture"],
] as const;

const MORE = [
  ["troubleshooting", "Troubleshooting"],
  ["settings", "Optional settings"],
  ["updating", "Updating it later"],
] as const;

function Step({ n, children }: { n: number; children: ReactNode }) {
  const [id, title] = STEPS[n - 1]!;
  return <li id={id}><h2>{title}</h2>{children}</li>;
}

export default function Setup() {
  return (
    <div className="wrap guide">
      <div className="guide-body">
        <header>
          <h1>Setup guide</h1>
          <p className="lead">Put the server on Vercel, connect it to Claude and make a first picture, in seven steps. Everything here works in a phone browser.</p>
          <div className="need">
            <h2>Before you start</h2>
            <p>You need accounts with GitHub, Vercel, OpenAI and Claude, and some credit on the OpenAI one.</p>
          </div>
        </header>

        <ol className="steps">
          <Step n={1}>
            <p>Create an API key in the OpenAI platform settings, and set a monthly spend limit there. OpenAI may ask you to verify your organization before it lets you use image models.</p>
          </Step>
          <Step n={2}>
            <p>This is the password that keeps strangers from spending your credit. Let your password manager make one with at least 40 letters and numbers and no symbols. On a computer, you can run this:</p>
            <Code title="Terminal command">{`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`}</Code>
          </Step>
          <Step n={3}>
            <p>Put a copy of the code in your own GitHub account. In Vercel, choose <b>Add New</b>, then <b>Project</b>, pick the repository and deploy. The first version runs, but can&rsquo;t make pictures yet.</p>
          </Step>
          <Step n={4}>
            <p>In the project, open <b>Storage</b>, create a <b>Blob</b> store and choose <b>public</b> access. You can&rsquo;t change that choice later, and a private store won&rsquo;t work. Vercel connects it to the project for you.</p>
          </Step>
          <Step n={5}>
            <p>Open <b>Settings</b>, then <b>Environment Variables</b>, and add these two for Production:</p>
            <Code title="Environment variables">{"OPENAI_API_KEY=your OpenAI key\nMCP_SECRET=the secret you made"}</Code>
            <p>Then open <b>Deployments</b> and redeploy the latest one, because settings only reach new deployments.</p>
          </Step>
          <Step n={6}>
            <p>In Claude, open <b>Customize</b>, then <b>Connectors</b>, and choose <b>Add custom connector</b>. Paste your address with your own project name and secret:</p>
            <Code title="Connector address">{"https://YOUR-PROJECT.vercel.app/api/mcp?k=YOUR_SECRET"}</Code>
            <p>If Claude asks how people sign in, choose <b>No sign-in</b>. On a Team or Enterprise plan, an owner adds the connector.</p>
            <p className="warn"><b>Treat this address like a password.</b> Anyone who has it can spend your OpenAI credit.</p>
          </Step>
          <Step n={7}>
            <p>Start a new chat and send these, one at a time. The first is free, and the second costs about two cents.</p>
            <Code title="First message">{"Check the status of my image server."}</Code>
            <Code title="Second message">{"Draw a paper boat on a calm river at low quality."}</Code>
          </Step>
        </ol>

        <section id="troubleshooting">
          <h2>Troubleshooting</h2>
          <p>Find the message you see, then try the fix under it.</p>
          <dl className="rows">
            {ERRORS.map(([error, fix]) => <div key={error}><dt>{error}</dt><dd>{fix}</dd></div>)}
          </dl>
        </section>

        <section id="settings">
          <h2>Optional settings</h2>
          <p>You can leave these alone. The server works without them.</p>
          <dl className="rows">
            {SETTINGS.map(([name, what]) => <div key={name}><dt><code>{name}</code></dt><dd>{what}</dd></div>)}
          </dl>
        </section>

        <section id="updating">
          <h2>Updating it later</h2>
          <p>Vercel deploys every change on the main branch by itself. If a new version misbehaves, open <b>Deployments</b> in Vercel and roll back to the last good one.</p>
          <p>To change the secret, edit <code>MCP_SECRET</code>, redeploy, and add the connector again with the new address.</p>
        </section>
      </div>

      <nav className="contents" aria-labelledby="contents-title">
        <p id="contents-title">On this page</p>
        <ol>{STEPS.map(([id, title]) => <li key={id}><a href={`#${id}`}>{title}</a></li>)}</ol>
        <ul>{MORE.map(([id, title]) => <li key={id}><a href={`#${id}`}>{title}</a></li>)}</ul>
      </nav>
    </div>
  );
}
