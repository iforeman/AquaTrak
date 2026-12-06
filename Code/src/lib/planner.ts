import {
  setContext,
  formatVolume,
  isLivebearer,
  displayName,
  pairVerdict,
  getCareEstimate,
  getCleanupCrewScore,
  getSwimZoneBalance,
  getOriginScore,
  getTankInsights,
  computeBottleneck,
  getOrigin,
} from "./stockEngine";
import { DIVISORS, LOW_BIOLOAD_FACTOR, JUVENILE_FACTOR, RAG_GREEN } from "./bioload";
import { vendorFiltrationMultiplier, resolveFiltrationMultiplier } from "./filtration";
import type { Tank, EngineFish, PairFish } from "./stockEngine";
import tanksJson from "../data/vendor/tanks.json";
import fishJson from "../data/vendor/fish.json";

let rawTanks: Tank[] = tanksJson as Tank[];
let rawFish: EngineFish[] = fishJson as EngineFish[];

let tanks: Tank[] = [];
let fish: EngineFish[] = [];
let byName: Record<string, EngineFish> = {};

function rebuild(): void {
  tanks = (rawTanks || []).slice().sort((a, b) => (a.litres || 0) - (b.litres || 0));
  fish = (rawFish || []).slice().sort((a, b) => (a.species || "").localeCompare(b.species || ""));
  byName = {};
  fish.forEach((f) => { byName[f.species.toLowerCase()] = f; });
}
rebuild();

export function setPlannerData(data: { tanks?: Tank[]; fish?: EngineFish[] }): void {
  if (data.tanks) rawTanks = data.tanks;
  if (data.fish) rawFish = data.fish;
  rebuild();
}

export { tanks, fish, byName };

let unitKey = "metric";
export function setUnits(k: string): void { unitKey = k === "us" ? "us" : "metric"; }
export function units(): { vol: "gal" | "L"; temp: "F" | "C"; len: "in" | "cm" } {
  return unitKey === "us" ? { vol: "gal", temp: "F", len: "in" } : { vol: "L", temp: "C", len: "cm" };
}

export function filtrationConfig(filt: { count: unknown; type: unknown; media: unknown; maturity: unknown; multiplier?: number }) {
  return {
    isSimpleMode: true,
    simpleInput: { filtersCount: filt.count, mainFilterType: filt.type, mediaLevel: filt.media, maturity: filt.maturity },
    advancedInput: null,
    overrideEnabled: filt.multiplier != null,
    overrideMultiplier: filt.multiplier ?? null,
  };
}

const T = (s: string): string => s;
function ti(s: string, vars: Record<string, string | number>): string {
  let out = T(s);
  for (const k in vars) out = out.split("{" + k + "}").join(String(vars[k]));
  return out;
}

export interface EvalFish extends EngineFish {
  bioPoints?: number | null;
  isShoaling?: boolean;
  phMin?: number | null;
  phMax?: number | null;
  tempMinC?: number | null;
  tempMaxC?: number | null;
  aggressionLevel?: string;
  minGroupSize?: number | null;
  maxGroupSize?: number | null;
  isPredator?: boolean;
  maxSizeCm?: number;
}
export interface EvalStock { species: string; qty: number; isJuvenile?: boolean; fish: EvalFish }
type EvalRange = { min: number; max: number; lo: number; hi: number; ok?: boolean };
type EvalNote = { icon: string; text: string; link?: [string, string] };
type EvalPair = { a: string; b: string; level: string; reason: string; fix?: string };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function evaluate(tank: Tank, plants: string, filt: Parameters<typeof filtrationConfig>[0], stockList: EvalStock[], unitKey?: string): any {
  if (unitKey) setUnits(unitKey);
  return evaluateInner(tank, plants, filt, stockList || []);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function evaluateInner(tank: Tank, plants: string, filt: Parameters<typeof filtrationConfig>[0], cur: EvalStock[]): any {
  setContext({ stock: cur, customTank: null, selectedTankId: "", units: units() } as any);
  if (!tank) return { tank: null };
  const divisor = DIVISORS[plants as keyof typeof DIVISORS] || 5.0;
  const baseBioload = tank.litres / divisor;
  const config = filtrationConfig(filt);
  const filtMult = vendorFiltrationMultiplier ? vendorFiltrationMultiplier(tank.litres, baseBioload, config as any) : 1.0;
  const maxBioload = baseBioload * filtMult;
  let currentBioload = 0;
  let unknownBioloadCount = 0;
  const speciesQty: Record<string, number> = {};
  cur.forEach((s) => {
    speciesQty[s.species] = (speciesQty[s.species] || 0) + s.qty;
    const lowFactor = (s.fish.bioPoints != null && s.fish.bioPoints <= 2) ? LOW_BIOLOAD_FACTOR : 1.0;
    const juvFactor = s.isJuvenile ? JUVENILE_FACTOR : 1.0;
    if (s.fish.bioPoints == null) unknownBioloadCount++; // not counted, not invented
    currentBioload += (s.fish.bioPoints || 0) * juvFactor * s.qty * lowFactor;
  });
  const ratio = maxBioload > 0 ? currentBioload / maxBioload : 0;
  let bioRag: "green" | "amber" | "red" = "green";
  if (ratio > 1.0) bioRag = "red";
  else if (ratio > RAG_GREEN) bioRag = "amber";

  const phMins: number[] = [], phMaxs: number[] = [], tMins: number[] = [], tMaxs: number[] = [], zones: string[] = [], aggressors: string[] = [];
  let shoalQty = 0, totalQty = 0;
  cur.forEach((s) => {
    const q = speciesQty[s.species] ?? 0;
    totalQty += q;
    if (s.fish.isShoaling) shoalQty += q;
    if (s.fish.phMin != null && s.fish.phMax != null) { phMins.push(s.fish.phMin); phMaxs.push(s.fish.phMax); }
    if (s.fish.tempMinC != null && s.fish.tempMaxC != null) { tMins.push(s.fish.tempMinC); tMaxs.push(s.fish.tempMaxC); }
    if (s.fish.swimZone) zones.push(s.fish.swimZone.toLowerCase());
    const agg = (s.fish.aggressionLevel || "").toLowerCase();
    if (agg.includes("aggressive") || agg.includes("semi-aggressive")) aggressors.push(s.species);
  });
  const ph: EvalRange | null = phMins.length ? { min: Math.max(...phMins), max: Math.min(...phMaxs), lo: Math.min(...phMins), hi: Math.max(...phMaxs) } : null;
  if (ph) ph.ok = ph.min <= ph.max;
  const temp: EvalRange | null = tMins.length ? { min: Math.max(...tMins), max: Math.min(...tMaxs), lo: Math.min(...tMins), hi: Math.max(...tMaxs) } : null;
  if (temp) temp.ok = temp.min <= temp.max;
  const shoalScore = totalQty ? shoalQty / totalQty : 0;
  const uniqZones = [...new Set(zones)];
  const zoneFlag = cur.length > 1 && uniqZones.length === 1;

  const notes: EvalNote[] = [];
  const fv = (l: number): string => formatVolume(l);
  if (config.simpleInput.maturity === "newOrUnsure") notes.push({ icon: "warn", text: T("New or uncycled tank: add fish slowly over several weeks and wait for a complete nitrogen cycle (ammonia and nitrite reading 0) before stocking fully."), link: ["guide-nitrogen-cycle.html", "How to cycle a tank"] });
  if (ratio < RAG_GREEN && maxBioload > currentBioload) notes.push({ icon: "ok", text: ti("Room for about {n} more small fish (2 pts each) before the limit.", { n: Math.floor((maxBioload - currentBioload) / 2) }) });
  if (ratio > 1.0) notes.push({ icon: "bad", text: T("Over the bioload limit. Reduce stock, or increase filtration or plants.") });
  else if (ratio > RAG_GREEN) notes.push({ icon: "warn", text: T("Near the limit. Add fish cautiously and monitor parameters.") });
  if (ph && !ph.ok) notes.push({ icon: "bad", text: T("pH ranges don't overlap. Choose species with compatible pH.") });
  if (temp && !temp.ok) notes.push({ icon: "bad", text: T("Temperature ranges don't overlap.") });
  if (zoneFlag && uniqZones[0]) notes.push({ icon: "warn", text: ti("All fish swim in the {zone} zone. Consider top, mid and bottom variety.", { zone: T(uniqZones[0]) }) });
  if (cur.some((s) => isLivebearer(s.species))) notes.push({ icon: "warn", text: T("Livebearers: mixing males and females will almost certainly produce fry. Plan for it, or keep single-sex groups."), link: ["guide-livebearers-vs-egg-layers.html", "Livebearers vs egg-layers"] });
  if (aggressors.length === 1) notes.push({ icon: "warn", text: ti("{fish} is aggressive. Watch for fin nipping.", { fish: displayName(aggressors[0]!) }) }); // in range: length === 1
  if (aggressors.length > 1) notes.push({ icon: "bad", text: ti("Multiple aggressors: {fish}. Consider reducing.", { fish: aggressors.slice(0, 3).map(displayName).join(", ") }) });
  const groupIssues: { s: EvalStock; kind: "min" | "max"; n: number; q: number }[] = [];
  const sizeIssues: { s: EvalStock; need: number }[] = [];
  cur.forEach((s) => {
    const q = speciesQty[s.species] ?? 0;
    if (s.fish.tankMinL != null && tank.litres < s.fish.tankMinL) { sizeIssues.push({ s: s, need: s.fish.tankMinL }); notes.push({ icon: "bad", text: ti("{fish} needs at least {need}; this tank is {have}.", { fish: displayName(s.species), need: fv(s.fish.tankMinL), have: fv(tank.litres) }) }); }
    if (s.fish.minGroupSize && q < s.fish.minGroupSize) { groupIssues.push({ s: s, kind: "min", n: s.fish.minGroupSize, q: q }); notes.push({ icon: "bad", text: ti("{fish}: keep at least {n}, you have {q}.", { fish: displayName(s.species), n: s.fish.minGroupSize, q: q }) }); }
    if (s.fish.maxGroupSize && q > s.fish.maxGroupSize) { groupIssues.push({ s: s, kind: "max", n: s.fish.maxGroupSize, q: q }); notes.push({ icon: "bad", text: ti("{fish}: no more than {n}, you have {q}.", { fish: displayName(s.species), n: s.fish.maxGroupSize, q: q }) }); }
  });
  const hasPredator = cur.some((s) => s.fish.isPredator);
  const hasShrimp = cur.some((s) => /shrimp/i.test(s.species));
  const hasBig = cur.some((s) => (s.fish.maxSizeCm || 0) >= 25);
  if (hasPredator && tank.allowPredators === false) notes.push({ icon: "warn", text: T("This tank isn't rated for predatory fish - they need more length, filtration and a secure lid than it offers.") });
  if (hasBig && tank.allowLargeCichlids === false && tank.allowPredators === false) notes.push({ icon: "warn", text: T("You've added a large fish; this tank is sized for smaller community species. Check the adult size against the footprint.") });
  if (hasShrimp && tank.allowShrimp === false) notes.push({ icon: "warn", text: T("Shrimp are risky in this tank - its typical stocking includes fish that will hunt them.") });
  if (tank.stockingGuidance) notes.push({ icon: "ok", text: tank.stockingGuidance as string });
  if (unknownBioloadCount > 0) notes.push({ icon: "warn", text: `${unknownBioloadCount} species with unknown bioload not counted` });

  const pairs: EvalPair[] = [];
  for (let i = 0; i < cur.length; i++) {
    for (let j = i + 1; j < cur.length; j++) {
      const ci = cur[i], cj = cur[j];
      if (!ci || !cj) continue;
      const v = pairVerdict(ci.fish as PairFish, cj.fish as PairFish);
      pairs.push({ a: ci.species, b: cj.species, level: v.level, reason: v.reason, fix: v.fix });
    }
  }
  const nBad = pairs.filter((p) => p.level === "bad").length;
  const nWarn = pairs.filter((p) => p.level === "warn").length;

  const care = getCareEstimate(cur, currentBioload, maxBioload, filtMult, tank.litres, plants);
  const crew = getCleanupCrewScore(cur);
  const zb = getSwimZoneBalance(cur);
  const origin = cur.length ? getOriginScore(cur) : null;
  const facts = getTankInsights(cur, { ratio: ratio, bioRag: bioRag, plants: plants } as any).sort((a, b) => b.priority - a.priority);
  const bottleneck = cur.length ? computeBottleneck(tank, ratio, filtMult) : null;

  const problems = (ratio > 1.0 ? 1 : 0) + nBad + (ph && !ph.ok ? 1 : 0) + (temp && !temp.ok ? 1 : 0) + groupIssues.length + sizeIssues.length;
  const cautions = (ratio > RAG_GREEN && ratio <= 1.0 ? 1 : 0) + nWarn + (zoneFlag ? 1 : 0);
  let overall = "empty";
  if (cur.length) overall = problems ? "bad" : cautions ? "warn" : "good";

  return {
    tank, plants, baseBioload, filtMult, maxBioload, currentBioload, ratio, bioRag,
    ph, temp, shoalScore, zoneFlag, notes, pairs, nBad, nWarn, groupIssues, sizeIssues,
    care, crew, zb, origin, facts, bottleneck, totalQty, speciesQty, overall, problems, cautions,
    ...(unknownBioloadCount > 0 ? { unknownBioloadCount } : {}),
  };
}

export const EU_BANNED = new Set(["Weather Loach", "Oriental Weather Loach (Dojo Loach)", "Western Mosquitofish",
  "Eastern Mosquitofish", "Pumpkinseed Sunfish", "Giant Colombian Ramshorn"]);
export const POOLS = {
  school: ["Neon Tetra", "Cardinal Tetra", "Harlequin Rasbora", "Ember Tetra", "Rummy-nose Tetra", "Celestial Pearl Danio",
    "Zebra Danio", "Chili Rasbora", "Black Neon Tetra", "Glowlight Tetra", "Lemon Tetra", "Lambchop Rasbora", "Espei Rasbora",
    "Cherry Barb", "X-Ray Tetra", "Black Phantom Tetra", "Emperor Tetra", "Diamond Tetra", "Bleeding Heart Tetra",
    "Penguin Tetra", "Head-and-taillight Tetra", "Green Neon Tetra", "Congo Tetra", "Gold Barb", "Rosy Barb", "Odessa Barb",
    "Pentazona Barb", "Pearl Danio", "Blue Danio", "Glowlight Danio", "Orange Hatchet Danio", "Neon Blue Rasbora",
    "Emerald Dwarf Rasbora", "Dwarf Rasbora", "Red-tailed Rasbora", "Glowlight Rasbora", "Flame Tetra", "Silvertip Tetra",
    "Red Phantom Tetra", "Rosy Tetra", "Dwarf Pencilfish", "Coral Red Pencilfish", "Marbled Hatchetfish",
    "Silver Hatchet", "Forktail Blue-eye", "Threadfin Rainbowfish"],
  bottom: ["Panda Cory", "Bronze Cory", "Pygmy Cory", "Sterba's Cory", "Peppered Cory", "Julii Cory", "Salt And Pepper Cory",
    "Dwarf Cory", "Kuhli Loach", "Black Kuhli Loach", "Bristlenose Pleco", "Common Otocinclus", "Dwarf Chain Loach",
    "Zebra Loach", "Yoyo Loach", "Burmese Rosy Loach", "Borneo Hillstream Loach", "Rubberlip Pleco",
    "Long Finned Super Red Bristlenose Pleco", "Siamese Algae Eater"],
  centre: ["Honey Gourami", "Dwarf Gourami", "Pearl Gourami", "Sparkling Gourami", "Moonlight Gourami", "Sunset Gourami",
    "Thick-lipped Gourami", "Bolivian Ram", "German Blue Ram", "Cockatoo Cichlid", "Kribensis", "Angelfish", "Festivum Cichlid",
    "Discus"],
  cichlid: ["Bolivian Ram", "German Blue Ram", "Cockatoo Cichlid", "Kribensis", "Blue Ram", "Angelfish", "Festivum Cichlid"],
  live: ["Guppy", "Southern Platy", "Endler's Livebearer", "Variable Platy", "Green Swordtail", "Sailfin Molly", "Black Molly",
    "Dalmatian Molly"],
  rainbow: ["Boeseman's Rainbowfish", "Dwarf Neon Rainbowfish", "Threadfin Rainbowfish", "Turquoise Rainbowfish",
    "Celebes Rainbow", "Australian Rainbowfish", "Red Rainbowfish", "Lake Kutubu Rainbowfish", "Forktail Blue-eye",
    "Delicate Blue-eye", "Madagascar Rainbowfish"],
  cold: ["White Cloud Mountain Minnow", "Gold White Cloud Mountain Minnow", "Japanese Rice Fish (Medaka)", "Zebra Danio",
    "Rosy Barb", "Pearl Danio"],
  coldBottom: ["Borneo Hillstream Loach", "Gastromyzon punctulatus", "Hillstream Loach (Butterfly)"],
  coldCentre: ["Paradise Fish"],
  goldfish: ["Fantail Goldfish (fancy)", "Oranda (fancy)", "Ryukin (fancy)", "Black Moor (fancy)", "Ranchu (fancy)",
    "Telescope Goldfish", "Pompom Goldfish", "Common Goldfish", "Shubunkin (single-tail)", "Wakin Goldfish"],
  betta: ["Betta (Male)"],
  shrimp: ["Cherry Shrimp", "Amano Shrimp", "Blue Velvet Shrimp", "Yellow Neocaridina Shrimp", "Snowball Shrimp"],
  snail: ["Dusky Nerite Snail", "Mystery Snail", "Zebra Nerite", "Horn Nerite Snail", "Malaysian Trumpet Snail",
    "Japanese Trapdoor Snail", "Gold Rabbit Snail"]
};
export const VARIES_TIER: Record<string, string> = { "Bristlenose Pleco": "easy", "Marbled Hatchetfish": "moderate", "Angelfish": "moderate",
  "Bolivian Ram": "moderate", "Kribensis": "moderate", "Discus": "hard", "Blue Ram": "moderate" };
export function careTier(f: EngineFish): string {
  const c = ((f.careLevel as string | undefined) || "").toLowerCase();
  if (c === "easy") return "easy";
  if (c === "moderate" || c === "intermediate") return "moderate";
  if (c === "varies") return VARIES_TIER[f.species] || "moderate";
  return "hard";
}
export const SA_RE = /south america|amazon|brazil|peru|colomb|venezuel|guyan|guiana|orinoco|rio negro|paraguay|bolivia|ecuador/i;
export const OC_RE = /australia|new guinea|papua|irian/i;
export const ASIA_RE = /asia|indonesia|borneo|sumatra|java\b|thailand|malaysia|myanmar|burma|vietnam|cambodia|laos|india|sri lanka|bangladesh|china|japan|taiwan|philippin|singapore|sulawesi|celebes/i;
export function regionOf(f: EngineFish): string | null {
  const o = (f.origin as string | undefined) || "";
  if (SA_RE.test(o)) return "south_america";
  if (OC_RE.test(o)) return "oceania";
  if (ASIA_RE.test(o)) return "asia";
  if (!o || /various/i.test(o)) { const g = getOrigin(f.species); return g === "southeast_asia" ? "asia" : g === "australia" ? "oceania" : g; }
  return "other";
}
export const V: Record<string, unknown> = {};
export const WHY: Record<string, unknown> = {};
export const isInvert = (f: EngineFish): boolean => /shrimp|snail|nerite|crab|crayfish/i.test(f.species);
export const tiny = (f: EngineFish): boolean => (f.maxSizeCm as number | undefined || 99) <= 3.5;

export const COMMUNITY: [string, number, number][] = [["school", 1, 2], ["bottom", 1, 1], ["centre", 0, 1], ["crew", 0, 1]];
export const STYLES = [
  { id: "community", label: "Community", blurb: "Schooling fish, bottom dwellers and a centrepiece", roles: COMMUNITY, centre: true },
  { id: "nano", label: "Nano", blurb: "Tiny schooling fish for a small tank, with a cleanup crew",
    roles: [["school", 1, 2, tiny], ["bottom", 0, 1, (f: EngineFish) => tiny(f) || /otocinclus/i.test(f.species)], ["centre", 0, 1, (f: EngineFish) => /sparkling/i.test(f.species)], ["crew", 0, 2]] },
  { id: "shrimp", label: "Shrimp tank", blurb: "Shrimp first, with only the smallest, gentlest fish", shrimpFirst: true,
    roles: [["shrimp", 1, 2], ["school", 0, 1, tiny], ["bottom", 0, 1, (f: EngineFish) => /otocinclus|pygmy cory|dwarf cory/i.test(f.species)], ["snail", 0, 1]] },
  { id: "betta", label: "Betta", blurb: "One male betta with companions that will not nip or provoke him", signature: "betta",
    roles: [["betta", 1, 1], ["school", 0, 1, tiny], ["bottom", 0, 1, (f: EngineFish) => (f.maxSizeCm as number | undefined || 0) <= 6], ["snail", 0, 1]] },
  { id: "centre", label: "Centrepiece", blurb: "Built around a gourami, ram or angelfish", centre: true,
    roles: [["centre", 1, 1], ["school", 1, 1], ["bottom", 1, 1], ["crew", 0, 1]] },
  { id: "cichlid", label: "Dwarf cichlids", blurb: "Rams, kribs or apistos with dither fish", signature: "cichlid",
    roles: [["cichlid", 1, 1], ["school", 1, 2], ["bottom", 0, 1]] },
  { id: "live", label: "Livebearers", blurb: "Guppies, platies, mollies or swordtails - expect fry",
    roles: [["live", 1, 2], ["bottom", 1, 1], ["school", 0, 1], ["crew", 0, 1]] },
  { id: "rainbow", label: "Rainbowfish", blurb: "Active, colourful rainbowfish with bottom dwellers", signature: "rainbow",
    roles: [["rainbow", 1, 2], ["bottom", 1, 1], ["crew", 0, 1]] },
  { id: "cold", label: "Coldwater, no heater", blurb: "Species that live happily at room temperature", unheated: true,
    roles: [["cold", 1, 2], ["coldBottom", 0, 1], ["coldCentre", 0, 1], ["crew", 0, 1]] },
  { id: "goldfish", label: "Goldfish", blurb: "Fancy or single-tail goldfish, kept with their own kind", signature: "goldfish", unheated: true,
    roles: [["goldfish", 1, 2], ["snail", 0, 1, (f: EngineFish) => /mystery|trapdoor|rabbit/i.test(f.species)]] },
  { id: "amazon", label: "South American biotope", blurb: "Only species from South American waters", region: "south_america", centre: true, roles: COMMUNITY },
  { id: "asia", label: "Asian biotope", blurb: "Only species from South and Southeast Asian waters", region: "asia", centre: true, roles: COMMUNITY },
  { id: "oceania", label: "Australia & New Guinea", blurb: "Rainbowfish and blue-eyes from Australasian rivers", region: "oceania", signature: "rainbow",
    roles: [["rainbow", 1, 3], ["school", 0, 1], ["crew", 0, 1]] },
  { id: "add", label: "Add to my fish", blurb: "Keeps your current fish and suggests what to add", addMode: true }
];
export const WATERS = [["any", "Not sure"], ["soft", "Soft & acidic"], ["neutral", "Neutral"], ["hard", "Hard & alkaline"]];
export const WATER_PH = { soft: [6.0, 6.8], neutral: [6.8, 7.5], hard: [7.4, 8.2] };
export const EXTRAS = [["shrimpsafe", "Safe for shrimp"], ["nofry", "No fry"], ["calm", "Calm only"], ["noinverts", "No invertebrates"], ["noheater", "No heater"]];
export const VARIETY = [["simple", "Keep it simple"], ["balanced", "Balanced"], ["lots", "Lots of variety"]];

export function buildPlans(o: any): any {
  const strict = buildPlansWith(o, false);
  return strict.length ? strict : buildPlansWith(o, true);
}
export function buildPlansWith(o: any, relaxed: any): any {
  const style: any = STYLES.find(s => s.id === o.style);
  const tank = o.tank;
  if (!tank) return [];
  const L = tank.litres;
  const X = o.extras;
  const phT = (WATER_PH as any)[o.water];
  const fixed: any[] = style.addMode ? o.stock.map((s: any) => ({ f: s.fish, qty: s.qty, fixed: true })) : [];
  if (style.addMode && !fixed.length) return [];
  const mustF = o.must ? byName[o.must.toLowerCase()] : null;

  const careOk = (f: any) => o.care === 'any' ? careTier(f) !== 'hard' || o.care === 'any'
    : o.care === 'easy' ? careTier(f) === 'easy' : careTier(f) !== 'hard';
  const waterOk = (f: any) => !phT || f.phMin == null || (f.phMin <= phT[1] - 0.2 && f.phMax >= phT[0] + 0.2);
  const heatOk = (f: any) => !(style.unheated || X.has('noheater')) || (f.tempMinC != null && f.tempMinC <= 20);
  const base = (f: any, signature: any) => f && !EU_BANNED.has(f.species) && (!f.tankMinL || f.tankMinL <= L) &&
    (signature || careOk(f)) && waterOk(f) && heatOk(f) &&
    !(X.has('nofry') && isLivebearer(f.species)) && !(X.has('noinverts') && isInvert(f)) &&
    (!style.region || regionOf(f) === style.region || (isInvert(f) && regionOf(f) === style.region));
  const pool = (name: any, extra: any, signature: any) => {
    const names = name === 'crew' ? POOLS.shrimp.concat(POOLS.snail) : (POOLS as any)[name] || [];
    return names.map((n: any) => byName[n.toLowerCase()]).filter((f: any) => base(f, signature) && (!extra || extra(f)));
  };

  let roles: any;
  if (style.addMode) {
    const has = (re: any) => o.stock.some((s: any) => re.test(s.species) || re.test(s.fish.swimZone || ''));
    roles = [];
    if (!o.stock.some((s: any) => /bottom/i.test(s.fish.swimZone || '') && !isInvert(s.fish))) roles.push(['bottom', 0, 1]);
    roles.push(['school', 0, o.variety === 'lots' ? 2 : 1]);
    if (!o.stock.some((s: any) => POOLS.centre.includes(s.species))) roles.push(['centre', 0, 1]);
    if (!has(/shrimp|snail|nerite/i)) roles.push(['crew', 0, 1]);
  } else {
    roles = style.roles.map((r: any) => r.slice());
    if (o.variety === 'simple') roles = roles.map((r: any) => [r[0], r[1], Math.min(r[2], r[1] || 0), r[3]]).filter((r: any) => r[2] > 0);
    if (o.variety === 'lots') roles = roles.map((r: any) => [r[0], r[1], r[0] === 'crew' ? 2 : r[0] === 'school' ? Math.max(r[2], 2) : r[2], r[3]]);
  }
  if (X.has('shrimpsafe') && !X.has('noinverts') && !roles.some((r: any) => r[0] === 'shrimp')) {
    roles = roles.filter((r: any) => r[0] !== 'crew');
    roles.push(['shrimp', 1, 1]);
  }
  if (relaxed) roles = roles.map((r: any, i: number) => i === 0 || r[0] === 'shrimp' ? r : [r[0], 0, r[2], r[3]]);
  const rolePools = roles.map((r: any) => pool(r[0], r[3], style.signature === r[0]));
  if (roles.some((r: any, i: number) => r[1] > 0 && !rolePools[i].length)) return [];

  const verdict = (a: any, b: any) => {
    const k = a.species < b.species ? a.species + '|' + b.species : b.species + '|' + a.species;
    if (!V[k]) { const v = pairVerdict(a, b); V[k] = v.level; WHY[k] = v.reason; }
    return k;
  };
  const cherry = byName['cherry shrimp'];
  const shrimpBad = (f: any) => X.has('shrimpsafe') && cherry && f !== cherry && !isInvert(f) && V[verdict(f, cherry)] === 'bad';
  const pop: any = {};
  Object.values(POOLS).forEach(list => list.forEach((n, i) => { if (pop[n] == null || i < pop[n]) pop[n] = i; }));

  const choose = (list: any, lo: any, hi: any) => {
    const out: any[] = lo === 0 ? [[]] : [];
    list.forEach((f: any, i: number) => { out.push([f]); if (hi >= 2) list.slice(i + 1).forEach((g: any, j: number) => { out.push([f, g]); if (hi >= 3) list.slice(i + j + 2).slice(0, 12).forEach((h: any) => out.push([f, g, h])); }); });
    return out.filter(c => c.length >= lo && c.length <= hi);
  };
  const start = fixed.map(x => x.f).concat(mustF && base(mustF, true) && !fixed.some(x => x.f === mustF) ? [mustF] : []);
  if (mustF && !start.includes(mustF) && !fixed.some(x => x.f === mustF)) return [];
  for (let i = 0; i < start.length; i++) for (let j = i + 1; j < start.length; j++) if (!style.addMode && V[verdict(start[i], start[j])] === 'bad') return [];
  let beam: any[] = [start];
  roles.forEach((r: any, ri: number) => {
    const next: any[] = [];
    const opts = choose(rolePools[ri], mustF && rolePools[ri].includes(mustF) ? 0 : r[1], r[2]);
    beam.forEach(c => opts.forEach(o2 => {
      const merged = c.concat(o2);
      if (new Set(merged.map((f: any) => f.species)).size !== merged.length) return;
      for (const a of o2) {
        if (shrimpBad(a)) return;
        for (const b of merged) if (a !== b && (V[verdict(a, b)] === 'bad' || (X.has('calm') && V[verdict(a, b)] === 'warn'))) return;
      }
      next.push(merged);
    }));
    const quick = (c: any) => {
      const why = new Set();
      for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) { const k = verdict(c[i], c[j]); if (V[k] === 'warn') why.add(WHY[k]); }
      return c.reduce((s: number, f: any) => s + (pop[f.species] != null ? pop[f.species] : 25), 0) * 0.7 + why.size * 8 -
        (style.centre && c.some((f: any) => POOLS.centre.includes(f.species)) ? 22 : 0) - (o.variety === 'lots' ? c.length * 7 : 0);
    };
    beam = next.map(c => [quick(c), c]).sort((a, b) => a[0] - b[0]).slice(0, 450).map(x => x[1]);
  });

  const baseLoad = L / ((DIVISORS as any)[o.plants] || 5.0);
  const cap = baseLoad * (vendorFiltrationMultiplier ? vendorFiltrationMultiplier(L, baseLoad, filtrationConfig(o.filt) as any) : 1);
  const pts = (f: any, q: any) => (f.bioPoints || 0) * q * ((f.bioPoints != null && f.bioPoints <= 2) ? LOW_BIOLOAD_FACTOR : 1);
  const startQty = (f: any) => {
    const fx = fixed.find(x => x.f === f); if (fx) return fx.qty;
    if (f.maxGroupSize === 1) return 1;
    if (/goldfish|oranda|ryukin|moor|ranchu|shubunkin|wakin|fantail|telescope|pompom/i.test(f.species)) return 2;
    if (/snail|nerite/i.test(f.species)) return Math.max(2, Math.min(3, f.minGroupSize || 2));
    if (/shrimp/i.test(f.species)) return /amano|ghost/i.test(f.species) ? 4 : (style.shrimpFirst ? 12 : 8);
    if (/pleco|siamese/i.test(f.species)) return /siamese/i.test(f.species) ? 3 : 1;
    if (f.isShoaling || (f.minGroupSize || 0) > 1) return Math.max(f.minGroupSize || 6, 6);
    return /gourami|ram\b|cichlid|angelfish|kribensis|discus/i.test(f.species) ? Math.max(1, Math.min(2, f.minGroupSize || 1)) : 1;
  };
  const region = style.region;
  const plans: any[] = [];
  beam.forEach(c => {
    if (!c.length || c.length === fixed.length) return;
    let tLo = Math.max(...c.map((f: any) => f.tempMinC ?? -99)), tHi = Math.min(...c.map((f: any) => f.tempMaxC ?? 99));
    let pLo = Math.max(...c.map((f: any) => f.phMin ?? 0)), pHi = Math.min(...c.map((f: any) => f.phMax ?? 14));
    if (tHi - tLo < 1.5 || pHi - pLo < 0.3) return;
    if (phT && (Math.min(pHi, phT[1]) - Math.max(pLo, phT[0]) < 0.25)) return;
    if ((style.unheated || X.has('noheater')) && tLo > 20) return;
    const qty = c.map(startQty);
    let load = c.reduce((s: number, f: any, i: number) => s + pts(f, qty[i]), 0);
    if (load / cap > RAG_GREEN) return;
    const target = style.shrimpFirst ? 0.6 : 0.72;
    const isGold = (f: any) => POOLS.goldfish.includes(f.species);
    const growable = c.map((f: any, i: number) => (!fixed.some(x => x.f === f) && (f.isShoaling || isGold(f) || (style.shrimpFirst && /shrimp/i.test(f.species))) && !/snail/i.test(f.species)) ? i : -1).filter((i: any) => i >= 0);
    const capOf = (f: any) => isGold(f) ? 8 : /shrimp/i.test(f.species) ? 30 : /cory|loach/i.test(f.species) ? Math.max(10, Math.round(L / 25)) : Math.max(16, Math.round(L / 12));
    const step = (f: any) => isGold(f) ? 1 : 2;
    for (let guard = 0; growable.length && guard < 120; guard++) {
      const i = growable[guard % growable.length], f = c[i];
      if (growable.every((j: any) => qty[j] + step(c[j]) > capOf(c[j]))) break;
      if (qty[i] + step(f) > capOf(f)) continue;
      const nl = load + pts(f, step(f));
      if (nl / cap > target) { if (growable.every((j: any) => (load + pts(c[j], step(c[j]))) / cap > target)) break; continue; }
      qty[i] += step(f); load = nl;
    }
    const ratio = load / cap;
    const why = new Set();
    for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) { const k = verdict(c[i], c[j]); if (V[k] === 'warn') why.add(WHY[k]); }
    const zones = new Set(c.map((f: any) => { const z = (f.swimZone || 'mid').toLowerCase(); return z.includes('bottom') || z.includes('surface') || z.startsWith('all') ? 'b' : z.startsWith('top') ? 't' : 'm'; }));
    let score = 100 - Math.abs(ratio - (style.shrimpFirst ? 0.5 : 0.65)) * 60 - why.size * 8 + zones.size * 6 -
      c.reduce((s: number, f: any) => s + (pop[f.species] != null ? pop[f.species] : 20), 0) * 0.7;
    score += Math.min(c.length, 5) * (o.variety === 'lots' ? 7 : o.variety === 'simple' ? -4 : 3);
    const centre = c.find((f: any) => POOLS.centre.includes(f.species));
    if (style.centre && centre) score += 14;
    if (centre && L >= 100 && (centre.maxSizeCm || 0) >= 5) score += 8;
    const genus = (f: any) => (f.scientificName || '').split(' ')[0].toLowerCase();
    const sch = c.filter((f: any) => POOLS.school.includes(f.species) || POOLS.rainbow.includes(f.species));
    for (let i = 0; i < sch.length; i++) for (let j = i + 1; j < sch.length; j++) if (genus(sch[i]) && genus(sch[i]) === genus(sch[j])) score -= 25;
    if (region && c.every((f: any) => regionOf(f) === region)) score += 6;
    plans.push({ c, qty, ratio, score });
  });
  plans.sort((a, b) => b.score - a.score);
  const added = (p: any) => p.c.filter((f: any) => !fixed.some(x => x.f === f) && f !== mustF);
  const sharedWith = (p: any, q: any) => { const s = new Set(added(q).map((f: any) => f.species)); return added(p).filter((f: any) => s.has(f.species)).length; };
  const out: any[] = [];
  for (const p of plans) {
    const n = added(p).length;
    if (out.some(q => sharedWith(p, q) > Math.max(0, Math.min(n, added(q).length) - 2))) continue;
    out.push(p);
    if (out.length >= 12) break;
  }
  for (const p of plans) {
    if (out.length >= 3) break;
    if (!out.includes(p) && !out.some(q => sharedWith(p, q) === added(p).length)) out.push(p);
  }
  return out.map(p => {
    const stock = p.c.map((f: any, i: number) => ({ species: f.species, qty: p.qty[i], fish: f, isJuvenile: false, isNew: !fixed.some(x => x.f === f) }));
    return { stock: stock, tank: tank, ev: evaluate(tank, o.plants, o.filt, stock, o.units) };
  }).filter(p => p.ev.overall !== 'bad');
}

export function planTitle(p: any, styleId: any): string {
  const style: any = STYLES.find(s => s.id === styleId);
  const shown = p.stock.filter((s: any) => (style.addMode ? s.isNew : true) && !(isInvert(s.fish) && p.stock.some((x: any) => !isInvert(x.fish))));
  const names = (shown.length ? shown : p.stock).map((s: any) => displayName(s.species));
  if (style.addMode) return 'Add ' + names.slice(0, 2).join(' & ');
  const lead = p.stock.find((s: any) => POOLS.centre.includes(s.species) || POOLS.betta.includes(s.species) || POOLS.goldfish.includes(s.species));
  const ordered = lead ? [displayName(lead.species)].concat(names.filter((n: any) => n !== displayName(lead.species))) : names;
  return ordered.slice(0, 2).join(' with ');
}

export const currentStockToPlan = (stock: any) =>
  (stock || []).map((s: any) => ({
    species: s.species,
    qty: s.qty,
    fish: s.fish as unknown as EngineFish,
    isJuvenile: !!(s.isJuvenile ?? s.juvenile),
    isNew: false,
  }));

const NEUTRAL_FILT = { type: 'unknown' as const, media: 'stock' as const, maturity: 'newOrUnsure' as const };

export const plannerFiltFromConfig = (cfg: any, litres?: number) =>
  (!cfg || Object.keys(cfg).length === 0)
    ? NEUTRAL_FILT
    : {
        type: cfg.filterType ?? 'unknown', media: cfg.mediaLevel ?? 'stock', maturity: cfg.maturity ?? 'newOrUnsure',
        ...(litres ? { multiplier: resolveFiltrationMultiplier(litres, cfg) } : {}),
      };

export interface PlannerUiArgs {
  style: string;   // a STYLES id: "add", "community", "nano", ...
  litres: number;  // tank litres -> o.tank.litres
  tank?: { [k: string]: unknown }; // extra tank fields (allowPredators ...); spread over litres
  plants?: string; // plant level -> o.plants (optional-safe; DIVISORS[plants]||5.0)
  stock?: any[];   // load.stock -> o.stock (via currentStockToPlan)
  filtration?: { filterType?: string; mediaLevel?: string; maturity?: string } | null;
  care?: string;
  water?: string;
  variety?: string;
  must?: string;
  units?: string;
  extras?: string[]; // EXTRAS ids -> a Set
}

export const plannerOptions = (a: PlannerUiArgs): any => ({
  style: a.style,
  tank: { litres: a.litres, ...(a.tank || {}) },
  plants: a.plants,
  care: a.care ?? 'any',
  water: a.water ?? 'any',
  variety: a.variety ?? 'balanced',
  must: a.must,
  units: a.units ?? 'metric',
  extras: new Set(a.extras || []),
  filt: plannerFiltFromConfig(a.filtration, a.litres),
  stock: currentStockToPlan(a.stock),
});

export const planAdditions = (plan: any): any[] =>
  ((plan && plan.stock) || []).filter((s: any) => s.isNew);

const DAY = 86400000;
export function stageOf(f: any): number {
  const sp = f.species.toLowerCase();
  if (/shrimp|otocinclus/.test(sp)) return 3;          // need mature biofilm to graze
  if (/snail|nerite/.test(sp)) return 0;
  if (POOLS.centre.includes(f.species) || POOLS.betta.includes(f.species) || POOLS.cichlid.includes(f.species) ||
      /gourami|cichlid|angelfish|discus|betta|\bram\b|kribensis|apistogramma/.test(sp)) return 4;
  const z = (f.swimZone || '').toLowerCase();
  if (/cory|corydoras|loach|pleco|otocinclus|siamese algae|catfish/.test(sp) || (z.includes('bottom') && !z.includes('mid'))) return 2;
  return careTier(f) === 'easy' ? 1 : 2;
}
export function timeline(stock: any[], tank: any, plants: any, filt: any, unitKey?: string, startMs?: number): any {
  if (!tank || !stock.length) return null;
  const isNew = filt && filt.maturity === 'newOrUnsure';
  const steps: any[] = [];
  let t: any = startMs;
  if (isNew) {
    steps.push({ kind: 'cycle', date: t, weeks: 5, add: [] });
    t += 35 * DAY;
  }
  const full = evaluate(tank, plants, filt, stock, unitKey);
  const capPts = full.maxBioload || 1;
  const ptsOf = (f: any, q: any) => (f.bioPoints || 0) * q * ((f.bioPoints != null && f.bioPoints <= 2) ? LOW_BIOLOAD_FACTOR : 1);
  const queue = stock.map(s => ({ s: s, stage: stageOf(s.fish) })).sort((a, b) => a.stage - b.stage);
  const batches: any[] = [];
  queue.forEach(({ s, stage }) => {
    const min = Math.max(1, s.fish.minGroupSize || 1);
    const per = ptsOf(s.fish, 1) || 0.01;
    const maxPerBatch = Math.max(min, Math.floor((capPts * 0.33) / per));
    const n = Math.max(1, Math.min(Math.ceil(s.qty / maxPerBatch), Math.floor(s.qty / min)));
    for (let i = 0; i < n; i++) {
      batches.push({ s: s, stage, qty: Math.floor(s.qty / n) + (i < s.qty % n ? 1 : 0) });
    }
  });
  let cur2: any = null;
  const added2: any = {};
  batches.forEach(b => {
    const p = ptsOf(b.s.fish, b.qty);
    const fits = cur2 && cur2.stage === b.stage && !cur2.add.some((a: any) => a.species === b.s.species) && (cur2.pts + p) <= capPts * 0.34;
    if (!fits) {
      if (cur2) { steps.push(cur2); t += (cur2.pts < capPts * 0.1 ? 7 : 14) * DAY; }
      cur2 = { kind: 'add', stage: b.stage, date: t, add: [], pts: 0 };
    }
    cur2.add.push({ species: b.s.species, qty: b.qty, fish: b.s.fish });
    cur2.pts += p;
  });
  if (cur2) steps.push(cur2);
  steps.forEach(st => {
    if (st.kind !== 'add') return;
    st.add.forEach((a: any) => { added2[a.species] = (added2[a.species] || 0) + a.qty; });
    const partial = stock.filter(s => added2[s.species]).map(s => ({ species: s.species, qty: added2[s.species], fish: s.fish, isJuvenile: s.isJuvenile }));
    st.ratio = evaluate(tank, plants, filt, partial, unitKey).ratio;
    st.total = partial.reduce((a: number, s: any) => a + s.qty, 0);
  });
  evaluate(tank, plants, filt, stock, unitKey);            // leave the engine on the full plan
  return { steps: steps, isNew: isNew, done: steps[steps.length - 1].date };
}
