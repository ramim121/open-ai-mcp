import type { ReactNode } from "react";
import Link from "next/link";
import { CopyButton } from "@/components/copy-button";
import { cents, Facts, Picture, Prompt, QUALITY } from "@/components/figures";
import { ArrowIcon } from "@/components/icons";
import * as show from "@/lib/showcase";

const ADDRESS = "https://YOUR-PROJECT.vercel.app/api/mcp?k=YOUR_SECRET";

const TOOLS = [
  ["generate_image", "Draws one to four pictures from a description.", "Paid"],
  ["edit_image", "Changes a picture, or combines up to 16 of them.", "Paid"],
  ["list_images", "Finds pictures you made before, by word or date.", "Free"],
  ["delete_image", "Removes pictures you no longer want.", "Free"],
  ["server_status", "Checks the key, the models and the storage.", "Free"],
] as const;

/** Measured on 25 December 2026, except the two marked cells, which are worked out from the square price. */
const PRICES = [
  ["Low", "$0.025", "$0.020", "Drafts and ideas"],
  ["Medium", "$0.044", "$0.034", "Everyday work, and the default"],
  ["High", "$0.053", "$0.042", "Finals, posters, small text"],
  ["Extra high", "$0.094", "$0.075*", "Close-up detail"],
  ["Max", "$0.21", "$0.17*", "Rarely worth it"],
] as const;

const FORMATS = [
  { example: show.bottle, className: "clear", title: "Transparent backgrounds", note: "The page shows through the glass. Ask for PNG or WebP." },
  { example: show.badge, className: "", title: "SVG files", note: "A real vector file for logos and icons, sharp at any size." },
  { example: show.paperBoat, className: "", title: "Looping GIFs", note: "Two to sixteen frames from one description." },
];

function Heading({ title, children }: { title: string; children: ReactNode }) {
  return <div className="heading"><h2>{title}</h2><p>{children}</p></div>;
}

export default function Home() {
  return (
    <>
      <section className="hero wrap">
        <div className="hero-words">
          <h1>Make and edit images in&nbsp;Claude</h1>
          <p className="lead">
            A remote MCP server that draws with GPT Image 2.6 on your own OpenAI key. Ask Claude for an image, and you get
            back a stored file, its link and what it cost.
          </p>
          <div className="actions">
            <Link className="button primary" href="/setup">Set up your own</Link>
            <a className="button" href="#examples">See examples</a>
          </div>
          <div className="address">
            <p>Connector address</p>
            <div><code>{ADDRESS}</code><CopyButton text={ADDRESS} what="connector address" /></div>
          </div>
        </div>
        <article className="card">
          <div className="call"><code>generate_image</code><span>Example result</span></div>
          <Picture example={show.teaStall} sizes="(max-width: 960px) 100vw, 620px" priority />
          <div className="card-body">
            <p>A tea stall in Old Dhaka at dusk, just after the rain.</p>
            <Facts example={show.teaStall} />
            <Prompt example={show.teaStall} label="Full prompt" />
          </div>
        </article>
      </section>

      <section id="tools" className="wrap">
        <Heading title="Tools">Claude picks the right one from what you ask. Only making and editing images costs money.</Heading>
        <ul className="tools">
          {TOOLS.map(([name, what, price]) => (
            <li key={name}><code>{name}</code><span>{what}</span><em className={price === "Free" ? "tag free" : "tag"}>{price}</em></li>
          ))}
        </ul>
      </section>

      <section id="examples" className="wrap">
        <Heading title="Examples">Every picture here was made by this server, with exactly the prompt shown. The time and cost are what it reported.</Heading>
        <div className="grid">
          <article className="card half">
            <div className="media poster"><Picture example={show.festivalPoster} sizes="(max-width: 720px) 80vw, 380px" /></div>
            <div className="card-body">
              <h3>Accurate text, Bangla included</h3>
              <p>Four lines of Bangla, copied exactly. Bangla prompts go to the Sunburst model without being asked.</p>
              <Facts example={show.festivalPoster} />
              <Prompt example={show.festivalPoster} />
            </div>
          </article>

          <article className="card half swap">
            <div className="media poster">
              <div className="stack">
                <Picture example={show.priceList} sizes="(max-width: 720px) 80vw, 380px" />
                <Picture example={show.priceListEdited} sizes="(max-width: 720px) 80vw, 380px" />
              </div>
              <fieldset className="switch">
                <legend className="hidden">Version</legend>
                <label><input type="radio" name="edit" value="before" />Before</label>
                <label><input type="radio" name="edit" value="after" defaultChecked />After</label>
              </fieldset>
            </div>
            <div className="card-body">
              <h3>Edits that leave the rest alone</h3>
              <p>The Growth price and the Business support hours change. Every other line stays where it was.</p>
              <Facts example={show.priceListEdited} />
              <Prompt example={show.priceListEdited} />
            </div>
          </article>

          <article className="card combine">
            <div className="inputs">
              <p>Three pictures in</p>
              {[show.bookshop, show.fox, show.bottle].map((e) => (
                <div key={e.url} className={e === show.bottle ? "clear" : ""}><Picture example={e} sizes="(max-width: 720px) 33vw, 220px" /></div>
              ))}
            </div>
            <div className="result">
              <p>One picture out</p>
              <Picture example={show.bookshopEdited} sizes="(max-width: 960px) 100vw, 820px" />
            </div>
            <div className="card-body">
              <h3>Several pictures combined into one</h3>
              <p>The fox takes the cat&rsquo;s place on the counter. The bottle lands on the attic desk.</p>
              <Facts example={show.bookshopEdited} />
              <Prompt example={show.bookshopEdited} />
            </div>
          </article>

          {FORMATS.map(({ example, className, title, note }) => (
            <article key={title} className="card third">
              <div className={`media square ${className}`}><Picture example={example} sizes="(max-width: 720px) 100vw, 370px" /></div>
              <div className="card-body">
                <h3>{title}</h3>
                <p>{note}</p>
                <Facts example={example} />
                <Prompt example={example} />
              </div>
            </article>
          ))}

          <article className="card">
            <Picture example={show.delta} sizes="(max-width: 1168px) 100vw, 1120px" />
            <div className="card-body">
              <h3>Up to 3,840 pixels on a side</h3>
              <p>This one is 2560 by 1440.</p>
              <Facts example={show.delta} />
              <Prompt example={show.delta} />
            </div>
          </article>
        </div>
      </section>

      <section id="quality" className="wrap">
        <Heading title="Quality levels">The same prompt at all five. Pick one to see what the extra money buys.</Heading>
        <div className="card quality">
          <div className="levels">
            <fieldset>
              <legend className="hidden">Quality</legend>
              {show.qualityLadder.map((e, i) => (
                <label key={e.quality}>
                  <input type="radio" name="quality" value={i} defaultChecked={i === 0} />
                  <b>{QUALITY[e.quality]}</b><span>{e.seconds} s</span><span>{cents(e.cost)}</span>
                </label>
              ))}
            </fieldset>
            <Prompt example={show.qualityLadder[0]!} />
          </div>
          <div className="stack">
            {show.qualityLadder.map((e) => <Picture key={e.quality} example={e} sizes="(max-width: 960px) 100vw, 640px" />)}
          </div>
        </div>
      </section>

      <section id="pricing" className="wrap">
        <Heading title="Pricing">You pay OpenAI directly. Flare and Sunburst cost the same; Flare is faster, Sunburst is better at detail.</Heading>
        <div className="table" role="region" aria-label="Price per image" tabIndex={0}>
          <table>
            <thead><tr><th scope="col">Quality</th><th scope="col">Square</th><th scope="col">Wide or tall</th><th scope="col">Good for</th></tr></thead>
            <tbody>
              {/* On phones the use sits under the name, and the last column is hidden. */}
              {PRICES.map(([name, square, wide, use]) => (
                <tr key={name}><th scope="row">{name}<small>{use}</small></th><td>{square}</td><td>{wide}</td><td>{use}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="fine">
          Price per image. Square is 1024 by 1024. Wide and tall are 1536 by 1024. Measured on 25 December 2026 from the
          tokens OpenAI counted. Prices marked * are worked out from the square price. An edit adds about a cent for each
          picture you send.
        </p>
      </section>

      <section className="wrap">
        <div className="next">
          <div>
            <h2>Set it up in seven steps</h2>
            <p>Everything works in a phone browser. You need accounts with GitHub, Vercel, OpenAI and Claude.</p>
          </div>
          <Link className="button primary" href="/setup">Read the setup guide<ArrowIcon /></Link>
        </div>
      </section>
    </>
  );
}
