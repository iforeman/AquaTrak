import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen, CalendarCheck, Droplets, Fish, GraduationCap, HeartPulse, Ruler, Settings, ShoppingBag, Sprout,
  Stethoscope, Wrench, type LucideIcon,
} from "lucide-react";
import { resolveLink, tutorialTankId } from "../lib/tutorial";
import { FluidContainer, PageHeader } from "../components/ui/page";

export interface MapItem { label: string; to: string; what: string }
export interface MapArea { id: string; title: string; why: string; Icon: LucideIcon; items: MapItem[] }

export const JOURNEY: { label: string; what: string; Icon: LucideIcon }[] = [
  { label: "Plan", what: "Pick a tank and what to keep", Icon: Ruler },
  { label: "Set up", what: "Equipment, plants and layout", Icon: Wrench },
  { label: "Stock", what: "Add fish, shrimp and snails", Icon: Fish },
  { label: "Look after", what: "Test, clean, feed, dose", Icon: CalendarCheck },
  { label: "Fix", what: "Sort out problems early", Icon: Stethoscope },
  { label: "Learn & share", what: "Look things up, keep records", Icon: BookOpen },
];

export const AREAS: MapArea[] = [
  { id: "plan", title: "Plan your tank", why: "Before you buy: what fits, and what gets on.", Icon: Ruler, items: [
    { label: "Help me choose", to: "/tools/help-me-choose", what: "Five questions, one ready-made setup" },
    { label: "Tank size", to: "/tools/tank-size", what: "Litres and weight from measurements" },
    { label: "Compatibility", to: "/tools/compat", what: "Which fish can live together" },
    { label: "Calculators", to: "/tools/calculators", what: "Water changes, doses, conversions" },
    { label: "Tools", to: "/tools", what: "Every tool and calculator in one place" },
    { label: "Fertiliser calculator", to: "/tools/fertiliser", what: "Plant food doses, no tank needed" },
  ] },
  { id: "setup", title: "Set up", why: "Your tanks, their kit and their look.", Icon: Wrench, items: [
    { label: "Aquariums", to: "/tanks",what: "All your tanks; add a new one" },
    { label: "Equipment", to: "/tank/{tank}/equipment", what: "Filters, lights, heaters and their upkeep" },
    { label: "Aquascape", to: "/tank/{tank}/scape", what: "Sketch rocks, wood and plants" },
  ] },
  { id: "stock", title: "Fish and plants", why: "Who lives in each tank, and how full it is.", Icon: Fish, items: [
    { label: "Stock", to: "/stock/{tank}", what: "Fish, shrimp, snails; bioload bar" },
    { label: "Plants", to: "/tank/{tank}/plants", what: "Light, CO₂ and placement needs" },
    { label: "Aquadex", to: "/aquadex", what: "Encyclopedia of species; add your own" },
    { label: "Breeding", to: "/breeding", what: "Projects from spawn to raised young" },
  ] },
  { id: "water", title: "Healthy water", why: "Know your water is safe, and see it change.", Icon: Droplets, items: [
    { label: "Water test", to: "/tank/{tank}/test", what: "Readings with Good / Caution / Danger" },
    { label: "Trends", to: "/tank/{tank}/stats", what: "Charts over weeks and months" },
    { label: "Tap water", to: "/water/tap", what: "What comes out of your tap" },
    { label: "Test kits", to: "/water/kits", what: "Strip colour charts" },
    { label: "Cycle coach", to: "/tank/{tank}/cycle", what: "Getting a new tank ready for fish" },
  ] },
  { id: "care", title: "Routine care", why: "The regular jobs, remembered for you.", Icon: CalendarCheck, items: [
    { label: "Care and reminders", to: "/care/{tank}", what: "Water changes, cleaning, feeding" },
    { label: "Fertiliser", to: "/tank/{tank}/fertiliser", what: "Plant food: how much and when" },
    { label: "Logbook", to: "/tank/{tank}/log", what: "The tank's diary, written for you" },
    { label: "Report", to: "/tank/{tank}/report", what: "One printable page per tank" },
  ] },
  { id: "help", title: "Something's wrong", why: "Calm, step-by-step help.", Icon: HeartPulse, items: [
    { label: "Diagnose", to: "/diagnose", what: "Signs you see → likely cause and cure" },
    { label: "Fix my tank", to: "/tank/{tank}/fix", what: "What to fix first from your last test" },
    { label: "Algae", to: "/algae", what: "Photos of each type and how to beat it" },
    { label: "SOS", to: "/sos/tank", what: "Emergency steps" },
  ] },
  { id: "money", title: "Money and shopping", why: "What it costs, and where you buy.", Icon: ShoppingBag, items: [
    { label: "Finances", to: "/finances", what: "Money, invoices, contacts and reports" },
    { label: "Overview", to: "/finances/overview", what: "Income, expenses and what is owed" },
    { label: "Budget", to: "/budget", what: "Spending and sales by month and tank" },
    { label: "Import spending", to: "/finances/import", what: "Read in a bank statement" },
    { label: "Category rules", to: "/finances/rules", what: "Sort imported lines for you" },
    { label: "Budgets", to: "/finances/budgets", what: "Monthly limits and recurring costs" },
    { label: "Invoices", to: "/invoices", what: "Sales and purchases, paid or owed" },
    { label: "New invoice", to: "/finances/invoices/new", what: "Make one to print" },
    { label: "Your details", to: "/finances/profile", what: "Your name and logo on invoices" },
    { label: "Reports", to: "/finances/reports", what: "Totals per supplier or customer" },
    { label: "Suppliers", to: "/suppliers", what: "Your shops and breeders" },
    { label: "Customers", to: "/customers", what: "People you sell to" },
    { label: "Pantry", to: "/tank/{tank}/pantry", what: "Food and treatments, and how much is left" },
    { label: "Storeroom", to: "/tank/{tank}/storeroom", what: "Spare equipment" },
  ] },
  { id: "you", title: "You and your data", why: "Make it yours; keep it safe.", Icon: Settings, items: [
    { label: "Tutorial", to: "/help", what: "A guided tour, chapter by chapter" },
    { label: "Sample data", to: "/settings", what: "Eight example tanks to try things on" },
    { label: "Backup", to: "/settings", what: "Save everything to one file" },
    { label: "Units", to: "/settings", what: "°C or °F, litres or gallons, currency" },
  ] },
];

const tint = "bg-[color-mix(in_oklab,var(--neu-accent)_14%,transparent)] text-[var(--neu-accent-ink)]";

function AreaCard({ area, tank }: { area: MapArea; tank: string | null }) {
  const { Icon } = area;
  return (
    <section aria-labelledby={`map-${area.id}`} className="neu-raised relative z-10 min-w-0 space-y-2 p-4">
      <header className="flex items-center gap-3">
        <span className={`flex size-11 shrink-0 items-center justify-center rounded-full ${tint}`}><Icon size={22} aria-hidden /></span>
        <div className="min-w-0">
          <h2 id={`map-${area.id}`} className="font-semibold leading-tight text-[var(--neu-text)]">{area.title}</h2>
          <p className="text-xs text-[var(--neu-text-muted)]">{area.why}</p>
        </div>
      </header>
      <ul className="space-y-1">
        {area.items.map((it) => (
          <li key={it.label}>
            <Link to={resolveLink(it.to, tank) ?? "/"} className="block rounded-[var(--neu-radius-sm)] px-2 py-1 hover:bg-[var(--neu-well-bg)]">
              <span className="text-sm font-medium text-[var(--neu-accent-ink)]">{it.label}</span>
              <span className="block text-xs text-[var(--neu-text-muted)]">{it.what}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function HelpMap() {
  const [tank, setTank] = useState<string | null>(null);
  useEffect(() => { void tutorialTankId().then(setTank); }, []);
  const [a, b, c, d, e, f, g, h] = AREAS;

  return (
    <FluidContainer className="@container">
      <PageHeader
        title="App map"
        info="Everything AquaTrak does, grouped the way you keep fish. Click any item to go there."
        actions={<Link to="/help" className="neu-btn inline-flex items-center gap-1.5 text-sm"><GraduationCap size={16} aria-hidden /> Tutorial</Link>}
      />

      <ol aria-label="The fish-keeping journey" className="grid grid-cols-3 gap-3 @3xl:grid-cols-6">
        {JOURNEY.map((j, i) => (
          <li key={j.label} className="neu-inset flex flex-col items-center gap-1 rounded-xl p-3 text-center">
            <span className={`flex size-10 items-center justify-center rounded-full ${tint}`}><j.Icon size={20} aria-hidden /></span>
            <span className="text-sm font-semibold text-[var(--neu-text)]"><span className="tabular-nums text-[var(--neu-text-muted)]">{i + 1}</span> {j.label}</span>
            <span className="text-xs text-[var(--neu-text-muted)]">{j.what}</span>
          </li>
        ))}
      </ol>

      <div className="relative grid gap-3 @2xl:grid-cols-2 @5xl:grid-cols-3">
        <svg aria-hidden className="pointer-events-none absolute inset-0 hidden h-full w-full @5xl:block" viewBox="0 0 300 300" preserveAspectRatio="none">
          {[[50, 50], [150, 40], [250, 50], [40, 150], [260, 150], [50, 250], [150, 260], [250, 250]].map(([x, y]) => (
            <line key={`${x}-${y}`} x1="150" y1="150" x2={x} y2={y} stroke="var(--neu-accent)" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
          ))}
        </svg>
        {a && <AreaCard area={a} tank={tank} />}
        {b && <AreaCard area={b} tank={tank} />}
        {c && <AreaCard area={c} tank={tank} />}
        {d && <AreaCard area={d} tank={tank} />}
        <div className="relative z-10 order-first flex flex-col items-center justify-center gap-2 rounded-[var(--neu-radius-lg)] bg-[var(--neu-nav-bg)] p-6 text-center text-[var(--neu-on-nav)] @2xl:col-span-2 @5xl:order-none @5xl:col-span-1">
          <Fish size={44} aria-hidden />
          <p className="text-xl font-bold">Your aquarium</p>
          <p className="text-sm opacity-80">Its water, its fish and plants, its care, its kit and its story: every area around it works on the tank you pick.</p>
          <Link to={tank ? `/tank/${tank}` : "/"} className="neu-btn mt-1 text-sm">Open my aquarium</Link>
        </div>
        {e && <AreaCard area={e} tank={tank} />}
        {f && <AreaCard area={f} tank={tank} />}
        {g && <AreaCard area={g} tank={tank} />}
        {h && <AreaCard area={h} tank={tank} />}
      </div>

      <p className="flex items-center gap-2 text-xs text-[var(--neu-text-muted)]"><Sprout size={14} aria-hidden /> New to the hobby? Start with Plan, then follow the journey left to right.</p>
    </FluidContainer>
  );
}
