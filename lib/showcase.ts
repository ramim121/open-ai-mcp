/**
 * The images on the public landing page. Every one was made by this server, with exactly the prompt shown.
 * They live in the Blob store, so delete_image refuses to remove them (see lib/storage.ts).
 * Times and costs are what the server reported for that call.
 */

const STORE = "https://godsd34rntotjus8.public.blob.vercel-storage.com/images/";

export type Example = {
  url: string;
  prompt: string;
  model: "Flare" | "Sunburst";
  quality: "low" | "medium" | "high" | "xhigh" | "max";
  width: number;
  height: number;
  seconds: number;
  cost: number;
  alt: string;
};

export const teaStall: Example = {
  url: `${STORE}2026-12-25T16-20-15-2.6-sunburst-cinematic-wide-photograph-of-a-tea-stall-ExhOzH8aGpdDh0bSYRVGNsnnFEbSST.png`,
  prompt:
    "Cinematic wide photograph of a tea stall in Old Dhaka at dusk just after monsoon rain. A middle-aged tea seller in a checked lungi and white vest pours tea in a long stream from a dented aluminium kettle. On the wooden counter stand exactly five small glass cups in a row, three full of milk tea and two empty, next to a glass jar of biscuits. A green CNG auto-rickshaw is parked on the left, a painted cycle rickshaw passes on the right with motion blur. Warm light from one hanging bulb, blue evening sky, reflections in puddles, steam from the kettle, tangled overhead wires, 35mm lens, shallow depth of field, natural skin and hands. No text or signs.",
  model: "Sunburst", quality: "high", width: 1536, height: 1024, seconds: 37, cost: 0.0419,
  alt: "A tea seller in Old Dhaka pours milk tea from a dented kettle into a row of five glasses on a rainy evening",
};

const KINGFISHER_PROMPT =
  "Macro photograph of a kingfisher perched on a mossy branch over a still river at sunrise, water droplets on its feathers, soft golden mist, blurred green reeds behind it, sharp eye, fine feather detail";

const kingfisher = (file: string, quality: Example["quality"], seconds: number, cost: number): Example => ({
  url: `${STORE}${file}`,
  prompt: KINGFISHER_PROMPT,
  model: "Sunburst", quality, width: 1024, height: 1024, seconds, cost,
  alt: `A kingfisher on a mossy branch at sunrise, made at ${quality} quality`,
});

export const qualityLadder: Example[] = [
  kingfisher("2026-12-25T16-23-30-2.6-sunburst-macro-photograph-of-a-kingfisher-perched-lOtSU2bW05gY05EJ1Yos0NodDR08Om.png", "low", 13, 0.025),
  kingfisher("2026-12-25T16-23-49-2.6-sunburst-macro-photograph-of-a-kingfisher-perched-X4pelAOAQq2i2i5Nq3bq0oaP8mISmm.png", "medium", 18, 0.0437),
  kingfisher("2026-12-25T16-24-28-2.6-sunburst-macro-photograph-of-a-kingfisher-perched-Z2rfEgwYUeOjYgRH5Y7dv7mk4KRIOw.png", "high", 38, 0.0529),
  kingfisher("2026-12-25T16-26-22-2.6-sunburst-macro-photograph-of-a-kingfisher-perched-4gB170PKd74G1gJrJzf8RLUwuUieGR.png", "xhigh", 60, 0.0939),
  kingfisher("2026-12-25T16-28-26-2.6-sunburst-macro-photograph-of-a-kingfisher-perched-MIJJR5Bs16uUW6f6c2h6IJSr8PM4Kb.png", "max", 123, 0.211),
];

export const priceList: Example = {
  url: `${STORE}2026-12-25T16-20-43-2.6-sunburst-a-clean-modern-printed-price-list-poster-2HRoXVMk5mjaUBxONMrmpBQbvKt1pu.png`,
  prompt: `A clean, modern printed price list poster for a fictional web agency, white background, dark navy text, one teal accent colour, clear grid, generous margins. Use exactly this text and no other text.
Title: "NORTHLEAF STUDIO"
Subtitle: "Website care plans 2027"
A table with four columns headed "Plan", "Pages", "Support", "Price per month" and four rows:
"Starter" | "Up to 5" | "Email, 48 hours" | "$39"
"Growth" | "Up to 20" | "Email, 24 hours" | "$89"
"Business" | "Up to 60" | "Phone, 8 hours" | "$179"
"Enterprise" | "Unlimited" | "Phone, 1 hour" | "$420"
Below the table, three bullet points: "Daily backups on every plan", "Free security updates", "Cancel with 30 days' notice"
Footer: "Prices exclude tax. Valid until 31 March 2027."`,
  model: "Sunburst", quality: "high", width: 1024, height: 1536, seconds: 27, cost: 0.0423,
  alt: "A price list poster for an invented web agency. The Growth plan costs $89 and Business support is by phone within 8 hours",
};

export const priceListEdited: Example = {
  url: `${STORE}2026-12-25T16-23-16-2.6-sunburst-change-the-growth-price-from-89-to-95-an-L4t7w8IgdraDmZVnAiCGIclChseZ3F.png`,
  prompt:
    'Change the Growth price from "$89" to "$95" and the word "Phone, 8 hours" to "Phone, 6 hours". Change nothing else: same fonts, colours, spacing, lines and all other text.',
  model: "Sunburst", quality: "high", width: 1024, height: 1536, seconds: 23, cost: 0.0538,
  alt: "The same price list after the edit. Growth now costs $95 and Business support is by phone within 6 hours",
};

export const festivalPoster: Example = {
  url: `${STORE}2026-12-25T16-21-17-2.6-sunburst-an-elegant-festival-poster-in-the-style-MlFzjNGLs74nqjLOxfxQT7gao7Ad6W.png`,
  prompt: `An elegant festival poster in the style of Bangladeshi alpona folk art, red and white with gold details, painted clay pots, an owl mask and marigolds framing the page. In the centre, clear and correctly spelled Bangla text in four lines, exactly:
"শুভ নববর্ষ ১৪৩৪"
"বৈশাখী মেলা ও সাংস্কৃতিক অনুষ্ঠান"
"১৪ এপ্রিল ২০২৭, সকাল ৯টা"
"প্রবেশ মূল্য: ৫০ টাকা"
The first line is the largest. No other text.`,
  model: "Sunburst", quality: "high", width: 1024, height: 1536, seconds: 34, cost: 0.0418,
  alt: "A red and white Bangla New Year poster with an owl mask, clay pots, marigolds and four lines of Bangla text",
};

export const bottle: Example = {
  url: `${STORE}2026-12-25T16-21-52-2.6-sunburst-product-cut-out-of-a-clear-glass-perfume-jZmFDLqa4g56UN5Tb2b5oxA5KsP538.png`,
  prompt:
    "Product cut-out of a clear glass perfume bottle with a brushed gold cap and pale pink liquid, three-quarter view, soft studio light, realistic glass refraction, a few thin fern leaves beside it with fine edges. Fully transparent background, no shadow on the ground, no text.",
  model: "Sunburst", quality: "high", width: 1024, height: 1024, seconds: 34, cost: 0.053,
  alt: "A pink glass perfume bottle with a gold cap and fern leaves, cut out so the page shows through",
};

export const badge: Example = {
  url: `${STORE}2026-12-25T16-39-02-2.6-flare-a-friendly-round-badge-logo-of-a-kingfis-sVcDKkPj26LMFCjuXfItXvTSgv9mhd.svg`,
  prompt: "A friendly round badge logo of a kingfisher diving, teal and orange flat shapes, bold outline, no text",
  model: "Flare", quality: "medium", width: 1024, height: 1024, seconds: 58, cost: 0.0477,
  alt: "A round badge of a kingfisher diving into water, in flat teal and orange shapes",
};

export const paperBoat: Example = {
  url: `${STORE}2026-12-25T16-31-06-2.6-flare-a-paper-boat-rocking-gently-on-stylised-oHfFWcFHqnRhyMoEbJMkossM45XrHv.gif`,
  prompt:
    "A paper boat rocking gently on stylised blue waves under a crescent moon, seamless loop, flat illustration, deep navy background, small moving reflections",
  model: "Flare", quality: "medium", width: 512, height: 512, seconds: 10, cost: 0.0625,
  alt: "An animated paper boat rocking on blue waves under a crescent moon",
};

export const bookshop: Example = {
  url: `${STORE}2026-12-25T16-28-35-2.6-flare-isometric-cutaway-illustration-of-a-cosy-b4B491CyL6SfASu0o6NzaAIggCwBRm.png`,
  prompt:
    "Isometric cutaway illustration of a cosy three-storey bookshop on a rainy evening. Ground floor: a cashier, a sleeping orange cat on the counter and a customer shaking an umbrella. Middle floor: tall shelves, a rolling ladder and a child reading in a window seat. Top floor: an attic with a writer at a desk under a skylight. Warm lamps inside, blue rain outside, soft clay-like materials, crisp small details, no text",
  model: "Flare", quality: "medium", width: 1536, height: 1024, seconds: 8, cost: 0.0344,
  alt: "A three-storey bookshop cut open on a rainy evening, with an orange cat asleep on the shop counter",
};

export const fox: Example = {
  url: `${STORE}2026-12-25T16-18-24-2.6-sunburst-a-simple-flat-illustration-of-a-red-fox-993OUNlR1vGQXs5HHH2k4pWD7Y3pIo.png`,
  prompt:
    'A simple flat illustration of a red fox sitting on green grass, plain light background. Under the fox, the Bengali words "শুভ নববর্ষ" in bold, clear lettering.',
  model: "Sunburst", quality: "low", width: 1024, height: 1024, seconds: 13, cost: 0.0249,
  alt: "A flat drawing of a red fox on grass above the Bangla words for happy new year",
};

export const bookshopEdited: Example = {
  url: `${STORE}2026-12-25T16-39-38-2.6-sunburst-keep-the-bookshop-from-the-first-image-e-CwqoJNGi38kcCJtdPRZkVVhLze6hkt.png`,
  prompt:
    "Keep the bookshop from the first image exactly as it is. Replace the sleeping orange cat on the shop counter with the fox from the second image, sitting up. Put the pink perfume bottle from the third image on the attic desk, large enough to notice. Match the bookshop's lighting and style. No text.",
  model: "Sunburst", quality: "high", width: 1536, height: 1024, seconds: 36, cost: 0.0703,
  alt: "The same bookshop, now with the red fox on the counter and the pink perfume bottle on the attic desk",
};

export const delta: Example = {
  url: `${STORE}2026-12-25T16-29-21-2.6-sunburst-aerial-photograph-of-a-winding-river-del-Casl2VyviMTHKt9W0OEnguf72WzEiy.png`,
  prompt:
    "Aerial photograph of a winding river delta at low tide, silver water channels branching like tree roots through dark mud and bright green mangrove, tiny wooden boats leaving thin wakes, early morning light, extremely fine detail",
  model: "Sunburst", quality: "high", width: 2560, height: 1440, seconds: 40, cost: 0.0555,
  alt: "A river delta at low tide seen from the air, with branching channels, mangroves and small wooden boats",
};

const ALL = [
  teaStall, ...qualityLadder, priceList, priceListEdited, festivalPoster, bottle, badge, paperBoat, bookshop, fox,
  bookshopEdited, delta,
];

export const SHOWCASE_URLS: ReadonlySet<string> = new Set(ALL.map((e) => e.url));
