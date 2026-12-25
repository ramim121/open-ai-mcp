import { afterEach, describe, expect, it, vi } from "vitest";
import { isPublicAddress } from "@/lib/fetch-image";
import { sniff } from "@/lib/media";
import { chooseModel, estimateCost, FLARE, SUNBURST } from "@/lib/models";
import { buildOptions } from "@/lib/options";
import { imageName } from "@/lib/storage";

afterEach(() => vi.unstubAllEnvs());
const today = new Date("2026-12-25T00:00:00Z");

describe("chooseModel", () => {
  const pick = (o: object, now = today) => chooseModel({ prompt: "a cat", task: "generate", ...o }, now);

  it("uses Flare for everyday images", () => expect(pick({}).id).toBe(FLARE));
  it.each([{ task: "edit" }, { quality: "high" }, { quality: "max" }, { prompt: "লেখা: শুভ নববর্ষ" }])(
    "uses Sunburst when detail matters: %o", (o) => expect(pick(o).id).toBe(SUNBURST));
  it("lets an explicit model win", () => expect(pick({ model: "flare", quality: "high" }).id).toBe(FLARE));
  it("replaces a retired model and says so", () => {
    const c = pick({ model: "gpt-image-1.5" });
    expect(c.id).toBe(FLARE);
    expect(c.note).toContain("retired");
  });
  it("keeps gpt-image-2 until its shutdown date", () => {
    expect(pick({ model: "gpt-image-2" })).toEqual({ id: "gpt-image-2" });
    expect(pick({ model: "gpt-image-2" }, new Date("2027-02-10")).id).toBe(SUNBURST);
  });
  it("survives a retired model left in OPENAI_IMAGE_MODEL", () => {
    vi.stubEnv("OPENAI_IMAGE_MODEL", "gpt-image-1.5");
    expect(pick({}).id).toBe(FLARE);
  });
  it("rejects unknown names", () => expect(() => pick({ model: "dall-e-9" })).toThrow(/Unknown model/));
});

describe("buildOptions", () => {
  it("defaults to a medium PNG", () => {
    expect(buildOptions({}, FLARE)).toEqual({ quality: "medium", output_format: "png", n: 1 });
  });
  it("defaults GIF to a size that works", () => {
    expect(buildOptions({ output_format: "gif" }, FLARE).size).toBe("512x512");
  });
  it.each([
    [{ size: "1000x1000" }, /multiples of 16/],
    [{ size: "512x512" }, /655,360/],
    [{ size: "4096x2048" }, /3840/],
    [{ size: "3200x800" }, /3:1/],
    [{ size: "big" }, /not valid/],
    [{ background: "transparent", output_format: "jpeg" as const }, /JPEG/],
    [{ output_compression: 50 }, /webp or jpeg/],
    [{ output_format: "svg" as const, n: 2 }, /n=1/],
    [{ frame_count: 4 }, /gif/],
  ])("refuses %o before spending money", (o, error) => {
    expect(() => buildOptions(o, FLARE)).toThrow(error);
  });
  it("refuses new features on gpt-image-2", () => {
    expect(() => buildOptions({ output_format: "svg" }, "gpt-image-2")).toThrow(/does not support/);
  });
  it("refuses a mask with GIF", () => expect(() => buildOptions({ output_format: "gif" }, FLARE, true)).toThrow(/mask/));
});

it("estimates cost from tokens", () => {
  const usage = { input_tokens: 1100, output_tokens: 1000, input_tokens_details: { text_tokens: 100, image_tokens: 1000 } };
  expect(estimateCost(FLARE, usage)).toBeCloseTo(0.0005 + 0.008 + 0.03);
  expect(estimateCost(FLARE, undefined)).toBeUndefined();
});

it.each([
  "127.0.0.1", "10.1.2.3", "172.20.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0",
  "::1", "fe80::1", "fd00::1", "::ffff:10.0.0.1", "64:ff9b::a00:1", "2002:a00:1::", "not-an-ip",
])("blocks %s", (ip) => expect(isPublicAddress(ip)).toBe(false));
it.each(["8.8.8.8", "76.76.21.21", "2606:4700::1111"])("allows %s", (ip) => expect(isPublicAddress(ip)).toBe(true));

it("recognises files by content", () => {
  expect(sniff(Buffer.from("<?xml version='1.0'?>\n<svg xmlns='x'>"))).toBe("image/svg+xml");
  expect(sniff(Buffer.from("<html><svg></svg></html>"))).toBeUndefined();
  expect(sniff(Buffer.from("GIF89a...."))).toBe("image/gif");
  expect(sniff(Buffer.alloc(0))).toBeUndefined();
});

it("names files so they can be searched", () => {
  const name = (p: string, total = 1) => imageName(p, FLARE, "png", 0, total, today);
  expect(name("A Red Fox!")).toBe("images/2026-12-25T00-00-00-2.6-flare-a-red-fox.png");
  expect(name("শুভ", 2)).toBe("images/2026-12-25T00-00-00-2.6-flare-image-1.png");
});
