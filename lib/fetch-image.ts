import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net, { type LookupFunction } from "node:net";
import { config, LIMITS } from "./config";
import { sniff, toEditable, type MediaType } from "./media";

/**
 * Download a source image from a URL someone gave us, without letting that URL reach
 * private addresses (SSRF), hang, or fill the memory.
 */

const TIMEOUT_MS = 20_000;
const MAX_REDIRECTS = 3;

const blocked = new net.BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) blocked.addSubnet(address, prefix, "ipv4");

/** Only global unicast IPv6 (2000::/3) is public. 6to4 and NAT64 can wrap a private IPv4 address. */
const publicV6 = new net.BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");
const wrappedV6 = new net.BlockList();
wrappedV6.addSubnet("2002::", 16, "ipv6");
wrappedV6.addSubnet("2001::", 32, "ipv6");
wrappedV6.addSubnet("2001:db8::", 32, "ipv6");

export function isPublicAddress(ip: string): boolean {
  if (net.isIPv4(ip)) return !blocked.check(ip, "ipv4");
  if (net.isIPv6(ip)) return publicV6.check(ip, "ipv6") && !wrappedV6.check(ip, "ipv6");
  return false;
}

/** Runs when the socket connects, so a name cannot pass a check and then resolve elsewhere. */
const safeLookup: LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 0);
    const bad = addresses.find((a) => !isPublicAddress(a.address));
    if (bad || !addresses[0]) {
      return callback(new Error(`${hostname} points to a private address, which is not allowed`), "", 0);
    }
    if (options.all) return (callback as unknown as (e: null, a: dns.LookupAddress[]) => void)(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
};

type Reply = { redirect: string } | { body: Buffer };

function get(url: URL, maxBytes: number, signal: AbortSignal, allowPrivate: boolean): Promise<Reply> {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (!allowPrivate && net.isIP(host) && !isPublicAddress(host)) {
    throw new Error(`${host} is a private address, which is not allowed`);
  }
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const req = client.get(
      url,
      {
        signal,
        headers: { Accept: "image/*", "User-Agent": "openai-image-remote-mcp" },
        ...(allowPrivate ? {} : { lookup: safeLookup }),
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400 && res.headers.location) {
          res.destroy();
          return resolve({ redirect: res.headers.location });
        }
        if (status !== 200) {
          res.destroy();
          return reject(new Error(`the site answered HTTP ${status}`));
        }
        const tooBig = () => {
          res.destroy();
          reject(new Error(`the file is larger than ${Math.floor(maxBytes / 1024 / 1024)} MB`));
        };
        if (Number(res.headers["content-length"]) > maxBytes) return tooBig();
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > maxBytes) return tooBig();
          chunks.push(chunk);
        });
        res.on("end", () => resolve({ body: Buffer.concat(chunks) }));
        res.on("error", reject);
      },
    );
    req.on("error", reject);
  });
}

export type SourceImage = { buf: Buffer; type: MediaType };

export async function fetchImage(rawUrl: string, maxBytes: number = LIMITS.sourceBytes): Promise<SourceImage> {
  const allowPrivate = config().allowPrivateHosts;
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  try {
    let url = new URL(rawUrl);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("only http and https links work");
      const reply = await get(url, maxBytes, signal, allowPrivate);
      if ("redirect" in reply) {
        url = new URL(reply.redirect, url);
        continue;
      }
      const type = sniff(reply.body);
      if (!type) throw new Error("the link did not return a PNG, JPEG, WebP, GIF or SVG image");
      return await toEditable(reply.body, type);
    }
    throw new Error("the link redirects too many times");
  } catch (err) {
    const reason = signal.aborted ? "it took longer than 20 seconds" : err instanceof Error ? err.message : String(err);
    throw new Error(`Could not load the image at ${rawUrl.split("?")[0]}: ${reason}.`);
  }
}
