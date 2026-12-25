# OpenAI image MCP server

**Live site:** https://open-ai-mcp-blush.vercel.app

A remote MCP server that gives Claude OpenAI's image models. It makes and edits images with **your** OpenAI key, stores
them in **Vercel Blob** and returns **public URLs** that work in pages, slides and documents. It is built for one person,
as a custom connector on claude.ai.

## Tools

| Tool | What it does | Costs money |
| --- | --- | --- |
| `generate_image` | Makes 1 to 4 images from a prompt | Yes |
| `edit_image` | Changes an image, or combines up to 16, with an optional mask | Yes |
| `list_images` | Lists and searches past images, newest first | No |
| `delete_image` | Permanently deletes images this server made | No |
| `server_status` | Checks the key, the models and the storage | No |

Both image tools take `model`, `size`, `quality`, `complexity`, `background`, `output_format` (png, webp, jpeg, svg, gif),
`output_compression`, `n`, `frame_count`, `frame_duration_ms` and `include_base64`. Each result has the URL, a small
preview, the time taken and the estimated cost.

SVG files are written by a cheap text model, `gpt-6-luna`, and get a transparent background unless you ask for another.
Change the model with `OPENAI_SVG_MODEL`, or pass `svg_model` for one image.

### Which model runs

`model: auto` picks **GPT Image 2.6 Sunburst** for edits, Bengali text and `high` or better quality, and **GPT Image 2.6
Flare** for everything else. Both have the same token price; Flare is faster. A request for a model that OpenAI has retired
runs on its replacement and says so. Model names, dates and prices all live in `lib/models.ts`.

## Deploy

The Vercel project is connected to this repository, so **merging to `main` deploys to production**. Other branches get a
preview deployment.

For a new project: import the repository in Vercel, connect a Blob store under **Storage**, add `OPENAI_API_KEY` and
`MCP_SECRET` under **Settings > Environment Variables**, and redeploy. `.env.example` lists every setting.

To undo a bad release: **Vercel > Deployments**, open the last good one, then **Instant Rollback**.

## Connect to Claude

In claude.ai, open **Settings > Connectors > Add custom connector** and paste:

```
https://YOUR-PROJECT.vercel.app/api/mcp?k=YOUR_MCP_SECRET
```

Anyone with this URL can spend your OpenAI credit, so keep it private and set a spend limit in OpenAI. To change the
secret, edit `MCP_SECRET`, redeploy, and update the connector.

After an update that adds tools, disconnect and reconnect the connector if Claude still shows the old list.

## Work on it

```bash
npm install
cp .env.example .env.local
npm run dev        # http://localhost:3000/api/mcp?k=...
npm run check      # types, tests and build
```

The tests run against stand-ins for OpenAI and Vercel Blob, so they cost nothing.

| File | Job |
| --- | --- |
| `app/api/mcp/route.ts` | MCP endpoint and access check |
| `app/api/health/route.ts` | Health check |
| `lib/tools.ts` | The tools and their descriptions |
| `lib/models.ts` | Models, automatic choice, retirement dates, prices |
| `lib/options.ts` | Option rules, checked before any money is spent |
| `lib/openai.ts` | OpenAI calls, retries, time limit, error hints |
| `lib/fetch-image.ts` | Safe download of source images |
| `lib/storage.ts` | Saving, listing and deleting in Blob |
| `lib/media.ts`, `lib/result.ts` | File types, previews and replies |

## Good to know

- Image URLs are public but hard to guess. Do not make private images with this server.
- Rate limits and server errors are retried up to 3 times. A timeout is not, because OpenAI may already have charged for it.
- `edit_image` refuses private network addresses, files over 20 MB and anything that is not an image.
- Costs are estimates from OpenAI's published token prices. The OpenAI usage page has the real figure.
