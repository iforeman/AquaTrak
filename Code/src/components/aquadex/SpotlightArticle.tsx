import { Fragment, type ReactNode } from "react";
import { Specimen, type Range } from "../../lib/aquadex/specimen";
import { type SpeciesPage } from "../../lib/catalog";
import { useUnits } from "../../hooks/useUnits";
import { formatTemp, type TempUnit } from "../../lib/units";

export interface JumpLink {
  id: string;
  label: string;
}

const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  rarr: "→",
  larr: "←",
  harr: "↔",
  ndash: "–",
  mdash: "—",
  reg: "®",
  copy: "©",
  trade: "™",
  deg: "°",
};

export function decodeEntities(s: string): string {
  return s.replace(
    /&(#x[0-9A-Fa-f]+|#[0-9]+|[a-zA-Z]+);/g,
    (m, code: string) => {
      if (code[0] === "#") {
        const cp =
          code[1] === "x" || code[1] === "X"
            ? parseInt(code.slice(2), 16)
            : parseInt(code.slice(1), 10);
        if (Number.isNaN(cp)) return m;
        try {
          return String.fromCodePoint(cp);
        } catch {
          return m;
        }
      }
      return NAMED[code] ?? m;
    },
  );
}

export function jumpLinks(
  s: Specimen,
  guide?: SpeciesPage,
  extras: JumpLink[] = [],
): JumpLink[] {
  const links: JumpLink[] = [];
  if (s.category === "plant") {
    links.push({ id: "sec-guide", label: "Profile & Care Guide" });
    links.push(...extras);
    return links;
  }

  links.push({ id: "sec-intro", label: "Introduction" });
  if (guide && guide.sections.length > 0) {
    guide.sections.forEach((sec, i) =>
      links.push({ id: `sec-g${i}`, label: sec.heading || `Section ${i + 1}` }),
    );
  } else {
    s.texts.forEach((t, i) =>
      links.push({ id: t.id || `sec-t${i}`, label: t.title || `Section ${i + 1}` }),
    );
  }
  if (guide && guide.faq.length > 0) {
    links.push({ id: "sec-faq", label: "FAQ" });
  }

  links.push(...extras);
  return links;
}

function co2Text(co2: boolean | null): string {
  if (co2 == null) return "not recorded";
  return co2 ? "Needed" : "None";
}

function rangeText(r: Range, digits = 1): string {
  if (!r) return "not recorded";
  const f = (n: number) => n.toFixed(digits);
  return r.min === r.max ? f(r.min) : `${f(r.min)}–${f(r.max)}`;
}

function tempRangeText(r: Range, temp: TempUnit): string {
  if (!r) return "not recorded";
  return r.min === r.max
    ? formatTemp(r.min, temp)
    : `${formatTemp(r.min, temp)}–${formatTemp(r.max, temp)}`;
}

type BodyBlock = { type: "p"; text: string } | { type: "ul"; items: string[] };

function bodyBlocks(body: string): BodyBlock[] {
  const blocks: BodyBlock[] = [];
  let prose: string[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (prose.length) {
      blocks.push({ type: "p", text: prose.join(" ").trim() });
      prose = [];
    }
    if (bullets.length) {
      blocks.push({ type: "ul", items: bullets });
      bullets = [];
    }
  };
  for (const raw of String(body ?? "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    if (line.startsWith("- ")) {
      if (prose.length) flush();
      bullets.push(line.slice(2).trim());
    } else {
      if (bullets.length) flush();
      prose.push(line);
    }
  }
  flush();
  return blocks;
}

function Head({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h3 id={id} className="text-lg font-semibold text-[var(--neu-text)]">
      {children}
    </h3>
  );
}

function IntroSection({ s }: { s: Specimen }) {
  return (
    <section aria-labelledby="sec-intro" className="scroll-mt-4">
      <Head id="sec-intro">Introduction</Head>
      <div className="mt-2 space-y-1 text-sm text-[var(--neu-text)]">
        <p>
          <span className="font-semibold">{s.name}</span>
          <span className="italic text-[var(--neu-text-muted)]"> {s.binomial}</span>
        </p>
        {s.family ? (
          <p className="text-[var(--neu-text-muted)]">Family: {s.family}</p>
        ) : null}
        {s.otherNames.length > 0 ? (
          <p className="text-[var(--neu-text-muted)]">
            Also known as {s.otherNames.join(", ")}
          </p>
        ) : null}
      </div>
    </section>
  );
}

function GuideSection({ id, sec }: { id: string; sec: SpeciesPage["sections"][number] }) {
  return (
    <section aria-labelledby={id} className="scroll-mt-4">
      <Head id={id}>{decodeEntities(sec.heading)}</Head>
      <div className="mt-2 space-y-2 text-sm leading-relaxed text-[var(--neu-text)]">
        {sec.paragraphs?.map((p, i) => (
          <p key={`p-${i}`}>{decodeEntities(p)}</p>
        ))}
        {sec.items && sec.items.length > 0 ? (
          <ul className="list-disc space-y-1 pl-5">
            {sec.items.map((it, i) => (
              <li key={`i-${i}`}>{decodeEntities(it)}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}

function FaqSection({ id, faq }: { id: string; faq: SpeciesPage["faq"] }) {
  return (
    <section aria-labelledby={id} className="scroll-mt-4">
      <Head id={id}>FAQ</Head>
      <div className="neu-raised mt-2 divide-y divide-[var(--neu-shadow)]">
        {faq.map((q, i) => (
          <details key={`faq-${i}`} className="p-3 first:rounded-t-lg last:rounded-b-lg">
            <summary className="flex cursor-pointer list-none select-none items-center justify-between gap-2 font-medium text-[var(--neu-text)]">
              <span>{decodeEntities(q.q)}</span>
              <span className="text-[var(--neu-accent-ink)]">▸</span>
            </summary>
            <p className="mt-2 text-sm leading-relaxed text-[var(--neu-text)]">
              {decodeEntities(q.a)}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}

function TextSection({ id, t }: { id: string; t: Specimen["texts"][number] }) {
  return (
    <section aria-labelledby={id} className="scroll-mt-4">
      <Head id={id}>{decodeEntities(t.title)}</Head>
      <div className="mt-2 space-y-3 text-sm leading-relaxed text-[var(--neu-text)]">
        {bodyBlocks(t.body).map((b, i) =>
          b.type === "ul" ? (
            <ul key={`ul-${i}`} className="list-disc space-y-1 pl-5">
              {b.items.map((it, j) => (
                <li key={`li-${i}-${j}`}>{decodeEntities(it)}</li>
              ))}
            </ul>
          ) : (
            <p key={`p-${i}`}>{decodeEntities(b.text)}</p>
          ),
        )}
      </div>
    </section>
  );
}

function PlantGuide({ s }: { s: Specimen }) {
  const { temp } = useUnits();
  const rows: [string, string][] = [
    ["Placement", s.placement ?? "not recorded"],
    ["Growth rate", s.growthRate ?? "not recorded"],
    ["Lighting", s.lighting ?? "not recorded"],
    ["CO₂", co2Text(s.co2)],
    ["pH range", rangeText(s.ph, 1)],
    ["Temperature range", tempRangeText(s.tempC, temp)],
  ];
  return (
    <section aria-labelledby="sec-guide" className="scroll-mt-4">
      <Head id="sec-guide">Profile & Care Guide</Head>
      <dl className="mt-2 text-sm">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="flex items-baseline justify-between gap-3 border-b border-[var(--neu-shadow)] py-1.5 last:border-b-0"
          >
            <dt className="text-[var(--neu-text-muted)]">{label}</dt>
            <dd className="text-right text-[var(--neu-text)]">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export interface SpotlightArticleProps {
  specimen: Specimen;
  guide?: SpeciesPage;
  children?: ReactNode;
}

export function SpotlightArticle({ specimen, guide, children }: SpotlightArticleProps) {
  const s = specimen;

  const blocks: ReactNode[] = [];
  if (s.category === "plant") {
    blocks.push(<PlantGuide key="sec-guide" s={s} />);
  } else {
    blocks.push(<IntroSection key="sec-intro" s={s} />);
    if (guide && guide.sections.length > 0) {
      guide.sections.forEach((sec, i) =>
        blocks.push(<GuideSection key={`sec-g${i}`} id={`sec-g${i}`} sec={sec} />),
      );
    } else {
      s.texts.forEach((t, i) =>
        blocks.push(<TextSection key={t.id || `sec-t${i}`} id={t.id || `sec-t${i}`} t={t} />),
      );
    }
    if (guide && guide.faq.length > 0) {
      blocks.push(<FaqSection key="sec-faq" id="sec-faq" faq={guide.faq} />);
    }
  }

  return (
    <article className="w-full min-w-0 space-y-3 gap-6 @5xl:columns-[24rem] [&_h3]:break-after-avoid">
      {blocks.map((b, i) => (
        <Fragment key={`b-${i}`}>
          {i > 0 ? <hr className="border-[var(--neu-shadow)]" /> : null}
          {b}
        </Fragment>
      ))}
      {children != null ? (
        <Fragment>
          <hr className="border-[var(--neu-shadow)]" />
          {children}
        </Fragment>
      ) : null}
    </article>
  );
}

export default SpotlightArticle;
