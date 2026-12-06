import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CheckCircle2, Circle, Map as MapIcon, PlayCircle } from "lucide-react";
import { CHAPTERS, DONE_KEY, neighbours, parseDone, resolveLink, tutorialTankId, videoSrc } from "../lib/tutorial";
import { settingsRepo } from "../lib/repos/settings";
import { FluidContainer, PageHeader } from "../components/ui/page";

export default function Tutorial() {
  const { chapter } = useParams();
  const current = CHAPTERS.find((c) => c.id === chapter) ?? CHAPTERS[0];
  if (!current) return null;
  return <TutorialChapter current={current} />;
}

function TutorialChapter({ current }: { current: (typeof CHAPTERS)[number] }) {
  const { prev, next } = neighbours(current.id);
  const [tank, setTank] = useState<string | null>(null);
  const [done, setDone] = useState<string[]>([]);

  useEffect(() => {
    void tutorialTankId().then(setTank);
    void settingsRepo.get(DONE_KEY, "[]").then((v) => setDone(parseDone(v))).catch(() => {});
  }, []);

  const toggle = (id: string) => {
    const nextDone = done.includes(id) ? done.filter((x) => x !== id) : [...done, id];
    setDone(nextDone);
    void settingsRepo.set(DONE_KEY, JSON.stringify(nextDone)).catch(() => {});
  };

  return (
    <FluidContainer className="@container">
      <PageHeader
        title="Tutorial"
        badges={<span className="text-sm whitespace-nowrap text-[var(--neu-text-muted)]">{done.length} of {CHAPTERS.length} chapters done</span>}
        actions={<Link to="/help/map" className="neu-btn inline-flex items-center gap-1.5 text-sm"><MapIcon size={16} aria-hidden /> App map</Link>}
      />

      <div className="grid gap-3 @3xl:grid-cols-[16rem_minmax(0,1fr)]">
        <nav aria-label="Chapters" className="neu-raised p-3">
          <ol className="space-y-1">
            {CHAPTERS.map((c, i) => (
              <li key={c.id}>
                <Link
                  to={`/help/${c.id}`}
                  aria-current={c.id === current.id ? "page" : undefined}
                  className="flex items-center gap-2 rounded-[var(--neu-radius-sm)] px-2 py-1.5 text-sm text-[var(--neu-text)] aria-[current=page]:bg-[var(--neu-nav-active)] aria-[current=page]:text-[var(--neu-on-nav-active)]"
                >
                  {done.includes(c.id) ? <CheckCircle2 size={16} aria-label="done" className="shrink-0 text-[var(--neu-ok)]" /> : <Circle size={16} aria-hidden className="shrink-0 opacity-50" />}
                  <span className="tabular-nums">{i + 1}.</span> {c.title}
                </Link>
              </li>
            ))}
          </ol>
        </nav>

        <article aria-labelledby="chapter-title" className="neu-raised min-w-0 space-y-4 p-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-[var(--neu-text-muted)]">Chapter {CHAPTERS.indexOf(current) + 1} of {CHAPTERS.length}</p>
            <h2 id="chapter-title" className="text-xl font-semibold text-[var(--neu-text)]">{current.title}</h2>
            <p className="text-[var(--neu-text-muted)]">{current.summary}</p>
          </div>

          <div className="grid gap-4 @5xl:grid-cols-2 @5xl:items-start">
          <figure className="space-y-1">
            <video
              key={current.id}
              src={videoSrc(current.id)}
              controls
              muted
              playsInline
              preload="metadata"
              className="neu-pressed aspect-[16/10] w-full rounded-xl bg-[var(--neu-well-bg)]"
              aria-label={`Video: ${current.title}`}
            />
            <figcaption className="inline-flex items-center gap-1 text-xs text-[var(--neu-text-muted)]">
              <PlayCircle size={14} aria-hidden /> A short clip of this part of the app, filmed with the sample aquariums.
            </figcaption>
          </figure>

          <section aria-label="Try it">
            <h3 className="mb-1 font-semibold text-[var(--neu-text)]">Try it</h3>
            <ol className="list-decimal space-y-1.5 pl-5 text-sm text-[var(--neu-text)]">
              {current.steps.map((s) => <li key={s}>{s}</li>)}
            </ol>
          </section>
          </div>

          {current.tips.length > 0 && (
            <aside className="neu-inset rounded-lg p-3 text-sm text-[var(--neu-text)]">
              <strong>Tip: </strong>{current.tips.join(" ")}
            </aside>
          )}

          <div className="flex flex-wrap gap-2">
            {current.links.map((l) => {
              const to = resolveLink(l.to, tank);
              return to ? (
                <Link key={l.label} to={to} className="neu-btn text-sm">{l.label}</Link>
              ) : (
                <span key={l.label} className="neu-btn cursor-not-allowed text-sm opacity-60" title="Add an aquarium, or load the sample data in Settings, first">{l.label}</span>
              );
            })}
          </div>
          {!tank && current.links.some((l) => l.to.includes("{tank}")) && (
            <p className="text-xs text-[var(--neu-text-muted)]">Some links need an aquarium: add one, or load the sample data in <Link to="/settings" className="underline">Settings</Link>.</p>
          )}

          <footer className="flex flex-wrap items-center gap-2 border-t border-[var(--neu-shadow)] pt-3">
            <button type="button" onClick={() => toggle(current.id)} className={done.includes(current.id) ? "neu-btn text-sm" : "neu-btn-primary text-sm"}>
              {done.includes(current.id) ? "Mark as not done" : "Mark as done"}
            </button>
            <span className="ml-auto flex gap-2">
              {prev && <Link to={`/help/${prev.id}`} className="neu-btn text-sm">‹ {prev.title}</Link>}
              {next && <Link to={`/help/${next.id}`} className="neu-btn text-sm">{next.title} ›</Link>}
            </span>
          </footer>
        </article>
      </div>
    </FluidContainer>
  );
}
