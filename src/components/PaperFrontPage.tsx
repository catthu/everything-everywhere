import type { PaperIssue } from "@/lib/paper";

interface Props {
  issue: PaperIssue;
  image?: { url: string; caption: string } | null;
}

// The World Street Journal — a period broadsheet rendered from a PaperIssue.
// Cream paper, black ink, column rules; deliberately un-themed (a newspaper
// does not have a dark mode).
export default function PaperFrontPage({ issue, image }: Props) {
  const stars = (
    <div className="my-2 text-center tracking-[0.6em] text-[10px] text-black/70" aria-hidden>
      ✻ ✻ ✻
    </div>
  );
  return (
    <div className="mx-auto max-w-5xl bg-[#f5f0e4] px-5 py-6 text-[#161310] shadow-2xl sm:px-8 [font-family:Georgia,'Times_New_Roman',serif]">
      {/* masthead */}
      <header className="border-b-2 border-black pb-2 text-center">
        <h1 className="text-4xl font-black tracking-tight sm:text-6xl [font-variant:small-caps]">
          {issue.masthead}
        </h1>
        {issue.motto && (
          <p className="mt-1 text-[11px] italic text-black/70">{issue.motto}</p>
        )}
      </header>
      <div className="flex items-center justify-between border-b border-black py-1 text-[11px] font-semibold uppercase tracking-wide">
        <span>{issue.edition}</span>
        <span className="text-[12px]">{issue.dateline}</span>
        <span>{issue.price}</span>
      </div>
      <div className="mb-4 mt-[3px] border-b-4 border-double border-black" />

      <div className="grid gap-6 md:grid-cols-12 md:[&>*+*]:border-l md:[&>*+*]:border-black/25 md:[&>*+*]:pl-6">
        {/* What's News — briefs column */}
        <section className="md:col-span-3">
          <h2 className="text-center text-2xl font-bold italic">What&rsquo;s News&mdash;</h2>
          {stars}
          <h3 className="text-center text-sm font-bold italic">Business and Finance</h3>
          <ul className="mt-2 space-y-3 text-[13px] leading-snug">
            {issue.whatsNews.business.map((b, i) => (
              <li key={i}>
                <span className="font-bold">{b.split(" ").slice(0, 3).join(" ")}</span>{" "}
                {b.split(" ").slice(3).join(" ")}
              </li>
            ))}
          </ul>
          {issue.whatsNews.world.length > 0 && (
            <>
              {stars}
              <h3 className="text-center text-sm font-bold italic">World-Wide</h3>
              <ul className="mt-2 space-y-3 text-[13px] leading-snug">
                {issue.whatsNews.world.map((b, i) => (
                  <li key={i}>
                    <span className="font-bold">{b.split(" ").slice(0, 3).join(" ")}</span>{" "}
                    {b.split(" ").slice(3).join(" ")}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        {/* lead article */}
        <article className="md:col-span-6">
          <h2 className="text-3xl font-bold leading-tight">{issue.lead.title}</h2>
          {issue.lead.deck && (
            <p className="mt-2 border-y border-black/30 py-1.5 text-center text-sm italic">
              {issue.lead.deck}
            </p>
          )}
          {image && (
            <figure className="float-right ml-4 mt-3 w-44 sm:w-52">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.url}
                alt={image.caption}
                className="border border-black/40 grayscale contrast-125 sepia-[0.25]"
              />
              <figcaption className="mt-1 text-center text-[10px] italic text-black/70">
                {image.caption}
              </figcaption>
            </figure>
          )}
          <div className="mt-3 space-y-3 text-[14px] leading-relaxed [text-align:justify]">
            {issue.lead.body.map((p, i) => (
              <p key={i} className={i === 0 ? "first-letter:float-left first-letter:mr-1.5 first-letter:text-5xl first-letter:font-bold first-letter:leading-[0.85]" : undefined}>
                {p}
              </p>
            ))}
          </div>
          {issue.secondary && (
            <div className="mt-5 border-t-2 border-black pt-3">
              <h3 className="text-xl font-bold leading-snug">{issue.secondary.title}</h3>
              {issue.secondary.deck && (
                <p className="mt-1 text-sm italic text-black/80">{issue.secondary.deck}</p>
              )}
              <div className="mt-2 space-y-3 text-[13.5px] leading-relaxed [text-align:justify]">
                {issue.secondary.body.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </div>
          )}
        </article>

        {/* outlook / analysis column */}
        <section className="md:col-span-3">
          {issue.outlook && (
            <>
              <h2 className="text-center text-xl font-black">{issue.outlook.title}</h2>
              <div className="mx-auto my-2 w-16 border-b-2 border-black" />
              <div className="space-y-3 text-[13px] leading-relaxed [text-align:justify]">
                {issue.outlook.body.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {issue.notice && (
        <footer className="mt-6 border-t border-black/40 pt-2 text-center text-[10px] italic text-black/60">
          {issue.notice}
        </footer>
      )}
    </div>
  );
}
