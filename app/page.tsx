import Link from "next/link";
import { cents, Picture, Prompt, Receipt } from "@/components/figures";
import * as show from "@/lib/showcase";

const LADDER_NAMES = ["Low", "Medium", "High", "Extra high", "Max"];
const TOP_COST = Math.max(...show.qualityLadder.map((e) => e.cost));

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

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="hero-picture"><Picture example={show.teaStall} sizes="100vw" priority /></div>
        <div className="hero-words">
          <h1>This picture cost four cents.</h1>
          <p>
            Ask Claude for an image. This server draws it with GPT Image 2.6 on your own OpenAI key, keeps the file and
            hands back a link with the price.
          </p>
          <Link className="button" href="/setup">Set up your own</Link>
        </div>
        <div className="hero-slip">
          <Receipt example={show.teaStall} />
          <Prompt example={show.teaStall} />
        </div>
      </section>

      <section className="ladder" aria-labelledby="ladder-title">
        <div className="ladder-words">
          <h2 id="ladder-title">Same bird, five prices</h2>
          <p>One prompt at every quality. Pick a bar to see what the extra money buys.</p>
          <fieldset className="bars">
            <legend className="hidden">Quality</legend>
            {show.qualityLadder.map((e, i) => (
              <label key={e.quality} style={{ "--share": e.cost / TOP_COST } as React.CSSProperties}>
                <input type="radio" name="quality" value={i} defaultChecked={i === 0} />
                <span className="bar" />
                <b>{LADDER_NAMES[i]}</b>
                <small>{cents(e.cost)}<br />{e.seconds} s</small>
              </label>
            ))}
          </fieldset>
          <Prompt example={show.qualityLadder[0]!} />
        </div>
        <div className="birds">
          {show.qualityLadder.map((e) => <Picture key={e.quality} example={e} sizes="(max-width: 900px) 100vw, 50vw" />)}
        </div>
      </section>

      <div id="gallery" className="gallery">
        <article className="show text-show">
          <div className="copy">
            <h2>It can spell, in two alphabets</h2>
            <p>Four lines of Bangla, copied exactly. Bangla prompts go to the Sunburst model without being asked.</p>
            <Prompt example={show.festivalPoster} />
          </div>
          <Picture example={show.festivalPoster} sizes="(max-width: 900px) 100vw, 40vw" />
          <Receipt example={show.festivalPoster} />
        </article>

        <article className="show swap">
          <div className="copy">
            <h2>Change two words, keep the rest</h2>
            <p>The Growth price and the Business support hours change. Every other line stays where it was.</p>
            <fieldset className="switch">
              <legend className="hidden">Version</legend>
              <label><input type="radio" name="edit" value="before" />Before</label>
              <label><input type="radio" name="edit" value="after" defaultChecked />After</label>
            </fieldset>
            <Prompt example={show.priceListEdited} open />
          </div>
          <div className="stack">
            <Picture example={show.priceList} sizes="(max-width: 900px) 100vw, 40vw" />
            <Picture example={show.priceListEdited} sizes="(max-width: 900px) 100vw, 40vw" />
          </div>
          <Receipt example={show.priceListEdited} />
        </article>

        <article className="show combine">
          <div className="copy">
            <h2>Three pictures in, one picture out</h2>
            <p>The fox takes the cat&rsquo;s place on the counter. The bottle lands on the attic desk.</p>
          </div>
          <div className="inputs">
            {[show.bookshop, show.fox, show.bottle].map((e) => (
              <figure key={e.url}><Picture example={e} sizes="(max-width: 900px) 33vw, 20vw" /></figure>
            ))}
          </div>
          <div className="result"><Picture example={show.bookshopEdited} sizes="(max-width: 900px) 100vw, 70vw" /></div>
          <Receipt example={show.bookshopEdited} />
          <Prompt example={show.bookshopEdited} />
        </article>

        <div className="trio">
          {[
            { e: show.bottle, title: "See-through backgrounds", note: "The page shows through the glass. Ask for PNG or WebP." },
            { e: show.badge, title: "SVG that stays sharp", note: "A real vector file for logos and icons, at any size." },
            { e: show.paperBoat, title: "Short looping GIFs", note: "Two to sixteen frames from one description." },
          ].map(({ e, title, note }) => (
            <article key={title}>
              <div className="tile"><Picture example={e} sizes="(max-width: 900px) 100vw, 33vw" /></div>
              <h3>{title}</h3>
              <p>{note}</p>
              <Receipt example={e} />
              <Prompt example={e} />
            </article>
          ))}
        </div>
      </div>

      <section className="wide">
        <Picture example={show.delta} sizes="100vw" />
        <div>
          <h2>Up to 3,840 pixels on a side</h2>
          <p>This one is 2560 by 1440 and cost {cents(show.delta.cost)}.</p>
          <Prompt example={show.delta} />
        </div>
      </section>

      <section id="prices" className="prices">
        <h2>What a picture costs</h2>
        <p>You pay OpenAI directly. Flare and Sunburst cost the same; Flare is faster, Sunburst is better at detail.</p>
        <div className="scroll">
          <table>
            <thead><tr><th scope="col">Quality</th><th scope="col">Square</th><th scope="col">Wide or tall</th><th scope="col">Good for</th></tr></thead>
            <tbody>
              {PRICES.map(([name, square, wide, use]) => (
                <tr key={name}><th scope="row">{name}</th><td>{square}</td><td>{wide}</td><td>{use}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="fine">
          Square is 1024 by 1024. Wide and tall are 1536 by 1024. Measured on 25 December 2026 from the tokens OpenAI
          counted. Prices marked * are worked out from the square price. An edit adds about a cent for each picture you send.
        </p>
      </section>

      <section className="tools">
        <h2>Five tools Claude can use</h2>
        <ul>
          {TOOLS.map(([name, what, price]) => (
            <li key={name}><code>{name}</code><span>{what}</span><em className={price === "Free" ? "free" : ""}>{price}</em></li>
          ))}
        </ul>
        <Link className="button" href="/setup">Read the setup guide</Link>
      </section>
    </>
  );
}
