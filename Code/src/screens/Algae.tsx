import SosRunner from "../components/SosRunner";
import { FluidContainer, PageHeader } from "../components/ui/page";
import type { Bundle } from "../lib/sos";
import { safeHref } from "../lib/supplierForm";
import algaeJson from "../data/vendor/algae.json";

interface Section {
  heading: string;
  paragraphs: string[];
  items: string[];
  rows: string[][];
}

export interface AlgaeImage {
  src: string;
  alt: string;
  caption: string;
  credit: string;
  license: string;
  licenseUrl: string;
  source: string;
}

interface AlgaeData {
  source: string;
  hub: { sections: Section[] };
  types: Array<{ slug: string; title: string; sections: Section[]; images?: AlgaeImage[] }>;
  tree: Bundle;
}

const algae = algaeJson as unknown as AlgaeData;

const resultLinks: Record<string, string> = Object.fromEntries(
  algae.types.map((t) => [t.slug, `#${t.slug}`]),
);

const types = [...algae.types].sort((a, b) => a.title.localeCompare(b.title));

const SectionBlock = ({ s }: { s: Section }) => (
  <div className="space-y-1">
    <h3 className="text-sm font-semibold text-[var(--neu-text)] uppercase mt-5">{s.heading}</h3>
    {s.paragraphs.map((p, j) => (
      <p key={j} className="text-sm text-[var(--neu-text)] leading-relaxed">
        {p}
      </p>
    ))}
    {s.items.length > 0 ? (
      <ul className="list-disc list-inside text-sm text-[var(--neu-text)] space-y-1">
        {s.items.map((it, k) => (
          <li key={k}>{it}</li>
        ))}
      </ul>
    ) : null}
    {s.rows.length > 0 ? <DataTable rows={s.rows} /> : null}
  </div>
);

const DataTable = ({ rows }: { rows: string[][] }) => {
  const [head, ...body] = rows;
  return (
    <div className="overflow-x-auto rounded-lg neu-pressed p-3">
      <table className="dense-table min-w-full text-sm">
        <thead>
          <tr>
            {(head ?? []).map((c, i) => (
              <th
                key={i}
                className="p-2 text-left font-semibold text-[var(--neu-text)]"
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((r, j) => (
            <tr key={j}>
              {r.map((c, i) => (
                <td key={i} className="p-2 border-t border-[var(--neu-shadow)] text-[var(--neu-text)] align-top">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export const AlgaeFigures = ({ images }: { images: AlgaeImage[] }) => (
  <div className="grid gap-3 sm:grid-cols-2">
    {images.map((im) => (
      <figure key={im.src} className="neu-pressed overflow-hidden rounded-xl">
        <img src={im.src} alt={im.alt} loading="lazy" className="aspect-[4/3] w-full object-cover" />
        <figcaption className="space-y-0.5 p-2 text-xs text-[var(--neu-text-muted)]">
          <span className="block text-[var(--neu-text)]">{im.caption}</span>
          <span className="block">
            Photo: {im.credit} ·{' '}
            {safeHref(im.licenseUrl || im.source) ? (
              <a href={safeHref(im.licenseUrl || im.source)} target="_blank" rel="noreferrer" className="underline">{im.license}</a>
            ) : (
              im.license
            )}{' '}
            · {safeHref(im.source) ? (
              <a href={safeHref(im.source)} target="_blank" rel="noreferrer" className="underline">Wikimedia Commons</a>
            ) : (
              'Wikimedia Commons'
            )}
          </span>
        </figcaption>
      </figure>
    ))}
  </div>
);

export const Algae = () => (
  <FluidContainer>
    <PageHeader title="Algae" info="Identify the algae you're seeing, then read the guide for that type." />

    <div className="grid items-start gap-3 xl:grid-cols-[1fr_2fr]">
      <SosRunner bundle={algae.tree} resultLinks={resultLinks} />

      <div className="neu-raised p-4 space-y-2">
        <h2 className="text-xs font-semibold text-[var(--neu-text)] uppercase">
          Algae hub &amp; identification
        </h2>
        {algae.hub.sections.map((s, i) => (
          <SectionBlock key={i} s={s} />
        ))}
      </div>
    </div>

    <div className="space-y-3">
      <h2 className="text-xs font-semibold text-[var(--neu-text)] uppercase">
        Algae types (A–Z)
      </h2>
      <div className="gap-3 md:columns-2 2xl:columns-3">
        {types.map((t) => (
          <section key={t.slug} id={t.slug} className="neu-raised mb-3 break-inside-avoid p-4 space-y-2 scroll-mt-6">
            <h2 className="text-lg font-semibold text-[var(--neu-text)]">{t.title}</h2>
            {t.images?.length ? <AlgaeFigures images={t.images} /> : null}
            {t.sections.map((s, i) => (
              <SectionBlock key={i} s={s} />
            ))}
          </section>
        ))}
      </div>
    </div>

    <p className="text-xs text-[var(--neu-text-muted)]">Source: {algae.source}</p>
  </FluidContainer>
);

export default Algae;
