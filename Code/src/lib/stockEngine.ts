import { RAG_GREEN, RAG_AMBER } from "./bioload";
import { evaluate, toCompatSpecies } from "./compatibility";
import type { FishSpecies } from "./catalog";

const CARE_NEAR_LIMIT = 0.8;
import speciesMeta from "../data/vendor/speciesMeta.json";

export interface EngineFish {
  species: string;
  tankMinL?: number | null;
  swimZone?: string | null;
  [k: string]: unknown;
}
export interface StockItem { species: string; qty: number; fish: EngineFish }
export interface Tank { litres: number; [k: string]: unknown }
export interface Context { stock?: StockItem[]; units?: { vol?: "L" | "gal" } }

export type Bottleneck = { rag: "red" | "amber" | "green"; factor: string; text: string };
export type ZoneBalance = { rank: "Balanced" | "Single zone"; rag: "good" | "weak"; text: string };
export type CleanupCrew = { rank: "Weak" | "Fair" | "Good" | "Strong" | "Elite"; rag: "red" | "amber" | "green"; explanation: string };

export const L_TO_GAL = 0.264172;

let stock: StockItem[] = [];
let unitVolume: "L" | "gal" = "L";

export function setContext(ctx: Context): void {
  if (ctx.stock) stock = ctx.stock;
  if (ctx.units) unitVolume = ctx.units.vol || unitVolume;
}

const T = (s: string): string => s;
function ti(s: string, vars: Record<string, string | number>): string {
  let out = T(s);
  for (const k in vars) out = out.split("{" + k + "}").join(String(vars[k]));
  return out;
}
export const displayName = (species: string): string => species;

export function formatVolume(litres: number): string {
  if (unitVolume === "gal") return (litres * L_TO_GAL).toFixed(1) + " gal";
  return Math.round(litres) + " L";
}

export function computeBottleneck(tank: Tank, ratio: number, filtrationMultiplier: number): Bottleneck {
  let spaceFish: string | null = null, spaceNeed = 0;
  stock.forEach((s) => {
    const need = s.fish.tankMinL || 0;
    if (need > (tank.litres || 0) && need > spaceNeed) { spaceNeed = need; spaceFish = s.species; }
  });
  if (spaceFish) {
    return { rag: "red", factor: T("Swimming space"),
      text: ti("{species} needs at least {need}; your tank holds {have}. Tank size is the binding limit here, before bioload.", { species: displayName(spaceFish), need: formatVolume(spaceNeed), have: formatVolume(tank.litres) }) };
  }
  const pct = Math.round(ratio * 100);
  if (ratio > RAG_GREEN) {
    const rag = ratio > RAG_AMBER ? "red" : "amber";
    if (filtrationMultiplier < 1.0) {
      return { rag, factor: T("Filtration"),
        text: T("Filtration is below the baseline for this volume, which caps capacity. Stronger or extra filtration raises the ceiling before you cut stock.") };
    }
    return { rag, factor: T("Biological waste"),
      text: ti("Bioload is the binding limit, at {pct}% of capacity. Reduce higher-waste fish, add plants, or boost filtration.", { pct }) };
  }
  return { rag: "green", factor: T("Biological waste"),
    text: ti("Comfortable headroom. Bioload (now {pct}%) is the first ceiling you will hit as you add fish.", { pct }) };
}

export function getCleanupCrewScore(stockList: { species: string }[]): CleanupCrew {
  const hasAlgae = (s: string) => /otocinclus|siamese algae|bristlenose|pleco|ancistrus|sae/.test((s || "").toLowerCase());
  const hasDetritus = (s: string) => /corydoras|cory\b|dwarf cory/.test((s || "").toLowerCase());
  const hasSnail = (s: string) => /nerite|mystery snail|ramshorn|mts|malaysian trumpet|assassin snail/.test((s || "").toLowerCase());
  const hasShrimp = (s: string) => /shrimp|amano|cherry shrimp|ghost shrimp|neocaridina|caridina/.test((s || "").toLowerCase());
  const species = stockList.map((s) => s.species);
  const algae = species.some(hasAlgae);
  const detritus = species.some(hasDetritus);
  const snail = species.some(hasSnail);
  const shrimp = species.some(hasShrimp);
  const count = [algae, detritus, snail, shrimp].filter(Boolean).length;
  let rank: CleanupCrew["rank"] = "Weak", rag: CleanupCrew["rag"] = "red", explanation = T("No algae eaters, detritus cleaners, snails, or shrimp.");
  if (count === 0) { /* vendor: keep Weak */ }
  else if ((algae && detritus && (snail || shrimp)) || count >= 3) { rank = "Elite"; rag = "green"; explanation = T("Algae eaters + detritus cleaners + snails/shrimp - full coverage."); }
  else if ((algae && (snail || shrimp)) || (detritus && (snail || shrimp)) || (algae && detritus)) { rank = "Strong"; rag = "green"; explanation = [algae && T("algae eaters"), detritus && T("detritus cleaners"), (snail || shrimp) && T("snails/shrimp")].filter(Boolean).join(" + ") + "."; }
  else if (count === 2) { rank = "Good"; rag = "green"; explanation = [algae && T("algae eaters"), detritus && T("detritus cleaners"), snail && T("snails"), shrimp && T("shrimp")].filter(Boolean).join(", ") + "."; }
  else { rank = "Fair"; rag = "amber"; explanation = T("Limited cleanup coverage. Add more variety for better tank maintenance."); }
  return { rank, rag, explanation };
}

export function getSwimZoneBalance(stockList: StockItem[]): ZoneBalance | null {
  const zones = { top: 0, mid: 0, bottom: 0 };
  stockList.forEach((s) => {
    const z = (s.fish.swimZone || "mid").toLowerCase();
    if (z.includes("top") || z === "top") zones.top += s.qty;
    else if (z.includes("bottom") || z === "bottom") zones.bottom += s.qty;
    else zones.mid += s.qty;
  });
  const total = zones.top + zones.mid + zones.bottom;
  if (total === 0) return null;
  const hasTop = zones.top > 0, hasMid = zones.mid > 0, hasBottom = zones.bottom > 0;
  const zoneCount = [hasTop, hasMid, hasBottom].filter(Boolean).length;
  if (zoneCount >= 2) return { rank: "Balanced", rag: "good", text: T("Fish spread across top, mid, and bottom zones.") };
  if (zoneCount === 1) return { rank: "Single zone", rag: "weak", text: T("All fish in one zone. Consider adding top or bottom dwellers.") };
  return { rank: "Balanced", rag: "good", text: T("Good zone distribution.") };
}

const termRe: Record<string, RegExp> = {};

export function slug(s: string): string {
  return (s || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

export function hasTerm(s: string, term: string): boolean {
  const re = termRe[term] || (termRe[term] = new RegExp("(^|[^a-z])" + term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  return re.test(s);
}

export function getCareLevel(species: string): string {
  const meta = speciesMeta;
  if (!meta.care_level) return "unknown";
  const s = (species || "").toLowerCase();
  for (const level of ["easy", "moderate", "challenging"] as const) {
    if (meta.care_level[level].some((term) => hasTerm(s, term))) return level;
  }
  return "unknown";
}

export function isMessySpecies(species: string): boolean {
  const meta = speciesMeta;
  if (!meta.messy) return false;
  const s = (species || "").toLowerCase();
  return meta.messy.some((term) => hasTerm(s, term));
}

export function getCareEstimate(
  stockList: StockItem[],
  currentBioload: number,
  maxBioload: number,
  filtrationMultiplier: number,
  tankLitres: number,
  plants: string,
) {
  if (!stockList || stockList.length === 0) return null;
  const cleanupCrew = getCleanupCrewScore(stockList);
  const ratio = maxBioload > 0 ? currentBioload / maxBioload : 0;
  const messyStock = stockList.filter((s) => isMessySpecies(s.species));
  const messyTotalQty = messyStock.reduce((sum, s) => sum + s.qty, 0);
  const messyNames = messyStock.map((s) => s.qty + " " + s.species).join(", ");

  let score = 35;
  const factors: { text: string; impact: string }[] = [];

  if (tankLitres !== undefined && tankLitres > 0) {
    if (tankLitres < 25) {
      score += 18;
      factors.push({ text: T("Nano tank (<25L) - waste builds fast; small volume = less dilution"), impact: "+" });
    } else if (tankLitres < 50) {
      score += 12;
      factors.push({ text: T("Small tank - more sensitive to waste accumulation"), impact: "+" });
    } else if (tankLitres < 80) {
      score += 5;
      factors.push({ text: T("Medium tank - moderate stability"), impact: "+" });
    } else if (tankLitres < 120) {
      score -= 2;
      factors.push({ text: T("Medium-large tank - good stability"), impact: "-" });
    } else if (tankLitres < 180) {
      score -= 8;
      factors.push({ text: T("Large tank - waste dilutes well; weekly or biweekly typical"), impact: "-" });
    } else {
      score -= 15;
      factors.push({ text: T("Very large tank (180L+) - high stability; biweekly often fine"), impact: "-" });
    }
  }

  if (plants) {
    if (plants === "heavily") {
      score -= 15;
      factors.push({ text: T("Heavily planted - plants absorb nitrate; can extend time between changes"), impact: "-" });
    } else if (plants === "mid") {
      score -= 8;
      factors.push({ text: T("Moderate planting helps with nitrate"), impact: "-" });
    } else if (plants === "lightly") {
      score -= 3;
      factors.push({ text: T("Light planting helps slightly"), impact: "-" });
    } else if (plants === "none") {
      score += 6;
      factors.push({ text: T("No plants - no nitrate uptake"), impact: "+" });
    }
  }

  if (messyStock.length > 0) {
    const scale = Math.min(2.5, 50 / Math.max(tankLitres || 50, 20));
    const messyImpact = Math.min(18, Math.round(messyTotalQty * 2 * scale));
    score += messyImpact;
    if (messyTotalQty >= 6 && tankLitres < 60) {
      factors.push({ text: ti("High-waste species: {names} - many in small tank = frequent changes", { names: messyNames }), impact: "+" });
    } else {
      factors.push({ text: ti("High-waste species: {names}", { names: messyNames }) + (tankLitres >= 100 ? " " + T("(diluted by tank size)") : ""), impact: "+" });
    }
  }

  if (ratio >= 1.0) {
    score += 18;
    factors.push({ text: T("Over bioload limit - waste builds fast"), impact: "+" });
  } else if (ratio >= CARE_NEAR_LIMIT) {
    score += 8;
    factors.push({ text: T("Near bioload limit"), impact: "+" });
  } else if (ratio < 0.5) {
    score -= 8;
    factors.push({ text: T("Light stocking - less waste"), impact: "-" });
  }
  if (cleanupCrew.rank === "Elite" || cleanupCrew.rank === "Strong") {
    score -= 10;
    factors.push({ text: T("Strong cleanup crew helps with waste"), impact: "-" });
  } else if (cleanupCrew.rank === "Weak") {
    score += 10;
    factors.push({ text: T("No cleanup crew - more manual maintenance"), impact: "+" });
  } else if (cleanupCrew.rank === "Fair") {
    score += 3;
    factors.push({ text: T("Limited cleanup coverage"), impact: "+" });
  }
  if (filtrationMultiplier >= 1.5) {
    score -= 10;
    factors.push({ text: T("Strong filtration extends time between changes"), impact: "-" });
  } else if (filtrationMultiplier >= 1.25) {
    score -= 5;
    factors.push({ text: T("Good filtration helps"), impact: "-" });
  }

  score = Math.max(0, Math.min(100, score));

  let frequency, careLevel, careRag;
  if (score <= 28) {
    frequency = T("Every 2 weeks");
    careLevel = T("Low");
    careRag = "green";
  } else if (score <= 48) {
    frequency = T("Weekly");
    careLevel = T("Moderate");
    careRag = "green";
  } else if (score <= 62) {
    frequency = T("2× per week");
    careLevel = T("Moderate-High");
    careRag = "amber";
  } else {
    frequency = T("2-3× per week");
    careLevel = T("High");
    careRag = "red";
  }

  const sunlightNote = T("Direct sunlight on the tank will increase algae growth - consider placement or shading.");
  const explanation = T('Based on tank size (bigger = more stable), plants, bioload, filtration, cleanup crew, and high-waste species. Use nitrate tests to confirm. <a href="guide-water-change-frequency.html">Water change guide</a>');

  return {
    frequency,
    careLevel,
    careRag,
    factors,
    explanation,
    sunlightNote,
  };
}

export function getOrigin(species: string): string | null {
  const meta = speciesMeta;
  if (!meta.origin) return null;
  const s = (species || "").toLowerCase();
  for (const [region, terms] of Object.entries(meta.origin)) {
    if ((terms as string[]).some((term) => hasTerm(s, term))) return region;
  }
  return null;
}

export function isLivebearer(species: string): boolean {
  const s = (species || "").toLowerCase();
  return /guppy|platy|platys|molly|mollies|swordtail|endler|mosquito fish|gambusia/.test(s);
}

export function getOriginScore(stockList: StockItem[]) {
  const regions = stockList.map((s) => getOrigin(s.species)).filter((r): r is string => !!r);
  if (regions.length === 0) return { rank: "Unknown", rag: "amber", pct: 0, regions: [] as string[], explanation: T("No origin data for your species.") };
  const uniq = [...new Set(regions)];
  const counts: Record<string, number> = {};
  regions.forEach((r) => { counts[r] = (counts[r] || 0) + 1; });
  const dominant = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  const pct = dominant ? Math.round((dominant[1] / regions.length) * 100) : 0;
  let rank = "Mixed", rag = "amber";
  if (uniq.length === 1) { rank = "Single region"; rag = "green"; }
  else if (pct >= 70) { rank = "Mostly matched"; rag = "green"; }
  else if (pct >= 50) { rank = "Partially matched"; rag = "amber"; }
  const regionLabels: Record<string, string> = {
    south_america: T("South America"),
    southeast_asia: T("Southeast Asia"),
    central_america: T("Central America"),
    africa: T("Africa"),
    australia: T("Australia"),
  };
  const explanation = uniq.length === 1
    ? ti("All fish from {region}.", { region: regionLabels[uniq[0]!] || uniq[0]! }) // in range: length === 1
    : ti("Regions: {regions}.", { regions: uniq.map((r) => regionLabels[r] || r).join(", ") });
  return { rank, rag, pct, regions: uniq, counts, explanation };
}

export interface PairFish {
  species: string;
  group?: string;
  scientificName?: string;
  aggressionLevel?: string;
  isPredator?: boolean;
  maxSizeCm: number;
  phMin?: number | null;
  phMax?: number | null;
  tempMinC?: number | null;
  tempMaxC?: number | null;
  temperament?: string;
  isFinNipper?: boolean;
  [k: string]: unknown;
}

export const JOKE_SPECIES = new Set(["Great White Shark"]);
export const INVERT_GROUPS = new Set(["invert-crustacean", "invert-snail", "crab"]);
export const FRAGILE_TINY = new Set(["tetra", "rasbora", "danio/minnow"]);
export const CICHLID_NAMES = ["cichlid", "angelfish", "discus", "oscar", " ram", "severum", "festivum",
  "jack dempsey", "convict", "firemouth", "jewel cichlid", "kribensis", "acara", "apisto",
  "frontosa", "mbuna", "peacock cichlid", "green terror", "flowerhorn"];
export const CICHLID_GENERA = ["cichlidae", "apistogramma", "mikrogeophagus", "pterophyllum", "symphysodon",
  "astronotus", "geophagus", "cichla", "amphilophus", "herichthys", "thorichthys", "andinoacara",
  "aequidens", "pelvicachromis", "maylandia", "metriaclima", "aulonocara", "pseudotropheus",
  "neolamprologus", "julidochromis", "tropheus", "cyphotilapia", "hemichromis", "labidochromis",
  "melanochromis", "cryptoheros", "vieja", "heros", "uaru", "satanoperca"];
export const EDITORIAL_FIN_NIPPERS = new Set(["Buenos Aires Tetra", "Serpae Tetra", "Black Skirt Tetra",
    "Black Widow Tetra", "Red Eye Tetra", "Silver Tip Tetra", "Colombian Tetra"]);

export function compatScore(a: PairFish, b: PairFish): number {
  if (a.species === b.species) return 1;
  let score = 1;
  const aAgg = (a.aggressionLevel || "").toLowerCase();
  const bAgg = (b.aggressionLevel || "").toLowerCase();
  const aAggressive = aAgg.includes("aggressive") || aAgg.includes("semi-aggressive");
  const bAggressive = bAgg.includes("aggressive") || bAgg.includes("semi-aggressive");
  if (aAggressive && bAggressive) score -= 0.5;
  if (a.isPredator && b.maxSizeCm < a.maxSizeCm * 0.62) score -= 0.6;
  if (b.isPredator && a.maxSizeCm < b.maxSizeCm * 0.62) score -= 0.6;
  if (finNipRisk(a) && b.maxSizeCm < 5) score -= 0.3;
  if (finNipRisk(b) && a.maxSizeCm < 5) score -= 0.3;
  const phOverlap = a.phMin != null && a.phMax != null && b.phMin != null && b.phMax != null &&
    Math.max(a.phMin, b.phMin) <= Math.min(a.phMax, b.phMax);
  if (!phOverlap && (a.phMin != null || b.phMin != null)) score -= 0.4;
  const tempOverlap = a.tempMinC != null && a.tempMaxC != null && b.tempMinC != null && b.tempMaxC != null &&
    Math.max(a.tempMinC, b.tempMinC) <= Math.min(a.tempMaxC, b.tempMaxC);
  if (!tempOverlap && (a.tempMinC != null || b.tempMinC != null)) score -= 0.4;
  return Math.max(0, Math.min(1, score));
}

export function looksLikeInvertName(nl: string): boolean {
  if (nl.includes("cichlid")) return false;
  return ["shrimp", "snail", "nerite", "crayfish", "fiddler crab", "vampire crab"].some((w) => nl.includes(w));
}

export function isCrustaceanHunter(f: PairFish): boolean {
  const nl = (f.species || "").toLowerCase();
  return (f.group || "").toLowerCase() === "crab" || /crayfish|lobster|crab/.test(nl);
}

export function isAssassinSnail(f: PairFish): boolean { return /assassin/.test((f.species || "").toLowerCase()); }

export function isPeacefulSnail(f: PairFish): boolean {
  const nl = (f.species || "").toLowerCase();
  return /snail|nerite|ramshorn|mts|malaysian trumpet/.test(nl) && !isAssassinSnail(f);
}

export function eatsSnails(f: PairFish): boolean {
  return /puffer|clown loach|yoyo|botia|skunk loach|zebra loach|dwarf chain loach|polka-dot loach|redtail loach|tiger loach|bengal loach|pakistani loach|horseface loach/.test((f.species || "").toLowerCase());
}

export function snailPhNearMiss(a: PairFish, b: PairFish): boolean {
  if (!isPeacefulSnail(a) && !isPeacefulSnail(b)) return false;
  if (numOverlap(a, b, "tempMinC", "tempMaxC") < 1.5) return false;
  const ph = numOverlap(a, b, "phMin", "phMax");
  return ph < 0.35 && ph >= -0.5;
}

export function speciesAisle(f: PairFish): string {
  const g = (f.group || "").toLowerCase();
  const nl = (f.species || "").toLowerCase();
  const sl = (f.scientificName || "").toLowerCase();
  if (INVERT_GROUPS.has(g) || looksLikeInvertName(nl)) return "invert";
  if (g === "goldfish" || nl.includes("goldfish")) return "goldfish";
  if (g === "cichlid" || CICHLID_NAMES.some((s) => nl.includes(s))) return "cichlid";
  if (CICHLID_GENERA.some((s) => sl.includes(s))) return "cichlid";
  return "tropical";
}

export function aggressiveBucket(f: PairFish): number {
  if (f.isPredator) return 2;
  const t = (f.temperament || "").toLowerCase();
  if (t.includes("semi-aggressive")) return 1;
  if (/mildly territorial|territorial when breeding|territorial when spawning/.test(t)
      || (t.includes("territorial") && t.includes("peaceful"))) return 1;
  if (["aggressive", "predatory", "territorial"].some((k) => t.includes(k))) return 2;
  return 0;
}

export function numOverlap(a: PairFish, b: PairFish, loK: string, hiK: string): number {
  const a0 = a[loK], a1 = a[hiK], b0 = b[loK], b1 = b[hiK];
  if ([a0, a1, b0, b1].some((v) => v == null)) return -1;
  return Math.min(a1 as number, b1 as number) - Math.max(a0 as number, b0 as number);
}

export function tempPhOverlapOk(a: PairFish, b: PairFish): boolean {
  if (numOverlap(a, b, "tempMinC", "tempMaxC") < 1.5) return false;
  if (numOverlap(a, b, "phMin", "phMax") < 0.35) return false;
  return true;
}

export function isJoke(f: PairFish): boolean { return JOKE_SPECIES.has(f.species); }

export function finNipRisk(f: PairFish): boolean { return !!f.isFinNipper || EDITORIAL_FIN_NIPPERS.has(f.species); }

export function tankMateAllowed(focal: PairFish, cand: PairFish): boolean {
  if (isJoke(cand) || isJoke(focal)) return false;
  const fa = speciesAisle(focal), ca = speciesAisle(cand);
  const nameF = (focal.species || "").toLowerCase();
  if (fa === "goldfish" || ca === "goldfish") return fa === "goldfish" && ca === "goldfish";
  if ((fa === "cichlid" && ca === "invert") || (fa === "invert" && ca === "cichlid")) {
    const inv = fa === "invert" ? focal : cand, cich = fa === "invert" ? cand : focal;
    if (!isPeacefulSnail(inv)) return false;
    return !(cich.isPredator || aggressiveBucket(cich) >= 2 || (cich.maxSizeCm || 0) > 20);
  }

  const cg = (cand.group || "").toLowerCase();
  const focalMax = focal.maxSizeCm || 0;
  const candMax = cand.maxSizeCm || 0;

  if (fa === "invert" && ca === "invert") {
    if (isCrustaceanHunter(focal) || isCrustaceanHunter(cand)) return false;
    if ((isAssassinSnail(focal) && isPeacefulSnail(cand)) ||
        (isAssassinSnail(cand) && isPeacefulSnail(focal))) return false;
    return true;
  }
  if (fa === "invert") {
    if (isPeacefulSnail(focal)) return !(cand.isPredator || eatsSnails(cand) || (aggressiveBucket(cand) >= 2 && (cand.maxSizeCm || 0) >= 8));
    if (cand.isPredator || aggressiveBucket(cand) >= 2) return false;
    if (ca === "cichlid" || candMax > 15.0 || (cand.species || "").toLowerCase().includes("betta")) return false;
    return true;
  }
  if (ca === "invert") {
    if (isPeacefulSnail(cand)) return !(focal.isPredator || eatsSnails(focal) || (aggressiveBucket(focal) >= 2 && (focal.maxSizeCm || 0) >= 8));
    if (focal.isPredator || aggressiveBucket(focal) >= 2) return false;
    if (fa === "cichlid" || focalMax > 15.0 || nameF.includes("betta")) return false;
    return true;
  }
  if (fa === "cichlid") {
    if (ca === "cichlid") {
      let agg: PairFish | null = null, vic: PairFish | null = null;
      if (focal.isPredator || aggressiveBucket(focal) >= 2) { agg = focal; vic = cand; }
      else if (cand.isPredator || aggressiveBucket(cand) >= 2) { agg = cand; vic = focal; }
      if (agg) {
        const aggMax = agg.maxSizeCm || 0, vicMax = vic!.maxSizeCm || 0;
        if (vicMax < Math.max(11.5, aggMax * 0.42)) return false;
        if (isLongFinned(vic!) && aggMax >= vicMax * 1.5) return false;
      }
      return true;
    }
    const bigOrMean = focalMax >= 11.0 || focal.isPredator || aggressiveBucket(focal) >= 2;
    if (bigOrMean) {
      if (FRAGILE_TINY.has(cg)) return false;
      if (candMax < Math.max(11.5, focalMax * 0.42)) return false;
      return true;
    }
    if (finNipRisk(cand) && (isLongFinned(focal) || aggressiveBucket(cand) >= 1)) return false;
    return true;
  }
  if (fa === "tropical" && ca === "cichlid") {
    if (candMax > 13.5 || aggressiveBucket(cand) >= 2 || cand.isPredator) return false;
    return true;
  }
  if (fa === "tropical" && ca === "tropical") {
    const fb = aggressiveBucket(focal), cb = aggressiveBucket(cand);
    if (fb <= 1 && cb >= 2) return false;
    if (fb >= 2 && cb === 0 && candMax <= Math.max(4.7, focalMax * 0.62)) return false;
    if (finNipRisk(cand) && !finNipRisk(focal) && isLongFinned(focal)) return false;
    return true;
  }
  return false;
}

export function avoidReason(focal: PairFish, cand: PairFish): string | null {
  const cn = displayName(cand.species), fn = displayName(focal.species);
  const fa = speciesAisle(focal), ca = speciesAisle(cand);
  if (fa === "goldfish" || ca === "goldfish") {
    if (fa === "goldfish" && ca === "goldfish") return null;
    return ca === "goldfish"
      ? T("Goldfish prefer cooler, harder water than tropical fish tolerate.")
      : T("Tropical fish run too warm for a goldfish tank.");
  }
  if (isPeacefulSnail(focal) || isPeacefulSnail(cand)) {
    const other = isPeacefulSnail(focal) ? cand : focal, on = displayName(other.species);
    if (eatsSnails(other)) return ti("{a} eats snails.", { a: on });
    if (other.isPredator) return ti("{a} is predatory and may eat snails.", { a: on });
    if (aggressiveBucket(other) >= 2) return ti("{a} is aggressive enough to pick at and injure snails.", { a: on });
    if (numOverlap(focal, cand, "tempMinC", "tempMaxC") < 1.5) return T("Temperature needs don't overlap.");
    if (!tempPhOverlapOk(focal, cand)) return T("pH ranges don't overlap enough.");
  }
  const fMax = focal.maxSizeCm || 0, cMax = cand.maxSizeCm || 0;
  if (cand.isPredator && !focal.isPredator && fMax < cMax * 0.85) return ti("{a} is predatory - it may eat or injure smaller, slower tankmates.", { a: cn });
  if (focal.isPredator && !cand.isPredator && cMax < fMax * 0.85) return ti("{a} is predatory - it may eat or injure smaller, slower tankmates.", { a: fn });
  if (finNipRisk(cand) && !finNipRisk(focal)) return isLongFinned(focal)
    ? ti("{a} is a fin-nipper and will shred {b}'s long fins.", { a: cn, b: fn })
    : ti("{a} is a fin-nipper - it tends to harass calmer, slower fish.", { a: cn });
  if (finNipRisk(focal) && !finNipRisk(cand)) return isLongFinned(cand)
    ? ti("{a} is a fin-nipper and will shred {b}'s long fins.", { a: fn, b: cn })
    : ti("{a} is a fin-nipper - it tends to harass calmer, slower fish.", { a: fn });
  if (aggressiveBucket(cand) >= 2 && aggressiveBucket(focal) === 0) return ti("{a} is too aggressive for a peaceful community - it will bully calmer tankmates.", { a: cn });
  if (aggressiveBucket(focal) >= 2 && aggressiveBucket(cand) === 0) return ti("{a} is too aggressive for a peaceful community - it will bully calmer tankmates.", { a: fn });
  if (!tempPhOverlapOk(focal, cand)) {
    return numOverlap(focal, cand, "tempMinC", "tempMaxC") < 1.5
      ? T("Temperature needs don't overlap.")
      : T("pH ranges don't overlap enough.");
  }
  const focalMax = focal.maxSizeCm || 0, candMax = cand.maxSizeCm || 0;
  if (candMax > 15 && focalMax < 8) return ti("{a} grows big enough to eat or stress small fish.", { a: cn });
  if (focalMax > 15 && candMax < 8) return ti("{a} grows big enough to eat or stress small fish.", { a: fn });
  if (fa === "invert" && ca === "invert") {
    if (isCrustaceanHunter(focal) || isCrustaceanHunter(cand))
      return ti("{a} will catch and eat shrimp and snails.", { a: isCrustaceanHunter(focal) ? fn : cn });
    return ti("{a} is a predatory snail that hunts other snails.", { a: isAssassinSnail(focal) ? fn : cn });
  }
  if (isPeacefulSnail(focal) && eatsSnails(cand)) return ti("{a} eats snails.", { a: cn });
  if (isPeacefulSnail(cand) && eatsSnails(focal)) return ti("{a} eats snails.", { a: fn });
  if (ca === "invert" || fa === "invert") return T("The invertebrate is at risk from this tank mate.");
  return T("Incompatible temperament or care needs.");
}

export function isLongFinned(f: PairFish): boolean {
  const g = (f.group || "").toLowerCase();
  const nl = (f.species || "").toLowerCase();
  if (g === "betta" || g === "gourami") return true;
  return ["betta", "guppy", "angelfish", "discus", "veiltail", "halfmoon", "fancy goldfish"].some((w) => nl.includes(w));
}

export function pairCaution(a: PairFish, b: PairFish): string | null {
  if (isPeacefulSnail(a) || isPeacefulSnail(b)) return null;
  if ((finNipRisk(a) && isLongFinned(b)) || (finNipRisk(b) && isLongFinned(a))) {
    const nip = displayName(a.isFinNipper ? a.species : b.species);
    return ti("{a} may nip long fins - keep it away from long-finned tankmates.", { a: nip });
  }
  const ba = aggressiveBucket(a), bb = aggressiveBucket(b);
  if (ba >= 1 && bb >= 1) return T("Both can be feisty - give them space, cover and broken sight-lines.");
  if (ba >= 1 && bb === 0) return ti("{a} can be territorial - give it space and broken sight-lines.", { a: displayName(a.species) });
  if (bb >= 1 && ba === 0) return ti("{a} can be territorial - give it space and broken sight-lines.", { a: displayName(b.species) });
  const aMax = a.maxSizeCm || 0, bMax = b.maxSizeCm || 0;
  const big = Math.max(aMax, bMax), small = Math.min(aMax, bMax);
  const bigFish = aMax >= bMax ? a : b;
  if (small > 0 && big >= small * 2.5 && (bigFish.isPredator || big >= 15)) {
    return T("Big size gap - the larger fish may eat or outcompete the smaller one.");
  }
  return null;
}

export function incompatSeverity(a: PairFish, b: PairFish): string {
  if (!tempPhOverlapOk(a, b)) return "bad";
  const ga = speciesAisle(a), gb = speciesAisle(b);
  if (ga === "invert" && gb === "invert") return "bad";
  if ((ga === "goldfish") !== (gb === "goldfish")) return "bad";
  const aMax = a.maxSizeCm || 0, bMax = b.maxSizeCm || 0;
  if (a.isPredator && !b.isPredator && bMax < aMax * 0.85) return "bad";
  if (b.isPredator && !a.isPredator && aMax < bMax * 0.85) return "bad";
  if ((aggressiveBucket(a) >= 2 && aggressiveBucket(b) === 0) ||
      (aggressiveBucket(b) >= 2 && aggressiveBucket(a) === 0)) return "bad";
  if ((finNipRisk(a) && isLongFinned(b)) || (finNipRisk(b) && isLongFinned(a))) return "bad";
  if ((ga === "invert" && (b.isPredator || aggressiveBucket(b) >= 2)) ||
      (gb === "invert" && (a.isPredator || aggressiveBucket(a) >= 2))) return "bad";
  if ((isPeacefulSnail(a) && eatsSnails(b)) || (isPeacefulSnail(b) && eatsSnails(a))) return "bad";
  return "warn";
}

export function pairFix(a: PairFish, b: PairFish): string {
  const ga = speciesAisle(a), gb = speciesAisle(b);
  if ((ga === "goldfish") !== (gb === "goldfish")) return T("Keep goldfish in their own cooler tank - they don't mix with tropicals.");
  if (!tempPhOverlapOk(a, b)) return numOverlap(a, b, "tempMinC", "tempMaxC") < 1.5
    ? T("Pick tankmates that share a temperature band, or run two separate tanks.")
    : T("Choose species with overlapping pH needs.");
  const aMax = a.maxSizeCm || 0, bMax = b.maxSizeCm || 0;
  if ((a.isPredator && !b.isPredator && bMax < aMax * 0.85) || (b.isPredator && !a.isPredator && aMax < bMax * 0.85))
    return T("Rehome the smaller fish, or give the predator a species-only setup.");
  if (ga === "invert" && gb === "invert") return T("House crayfish, crabs and assassin snails on their own - they prey on other inverts.");
  if ((isPeacefulSnail(a) && eatsSnails(b)) || (isPeacefulSnail(b) && eatsSnails(a))) return T("Keep snail-eaters such as loaches and puffers away from snails.");
  if (ga === "invert" || gb === "invert") return T("Keep shrimp & snails only with small, peaceful fish; add dense cover (moss, wood).");
  if ((aggressiveBucket(a) >= 2 && aggressiveBucket(b) === 0) || (aggressiveBucket(b) >= 2 && aggressiveBucket(a) === 0))
    return T("Add space, cover and sight-breaks, or remove the aggressor.");
  if ((a.isFinNipper && !b.isFinNipper) || (b.isFinNipper && !a.isFinNipper))
    return T("Keep the fin-nipper in a group of 6+ to spread out nipping, and skip long-finned tankmates.");
  if (aggressiveBucket(a) >= 1 && aggressiveBucket(b) >= 1) return T("Give a bigger footprint with cover and broken sight-lines.");
  if (Math.min(aMax, bMax) > 0 && Math.max(aMax, bMax) >= Math.min(aMax, bMax) * 2.2)
    return T("Watch feeding so the smaller fish gets its share, or pick more similar-sized tankmates.");
  return T("Double-check temperament and adult size before mixing.");
}

export function vendorPairVerdict(a: PairFish, b: PairFish): { level: string; reason: string; fix?: string } {
  const allowed = tankMateAllowed(a, b) && tankMateAllowed(b, a);
  const paramsOk = tempPhOverlapOk(a, b);
  if (allowed && !paramsOk && snailPhNearMiss(a, b)) {
    const snail = isPeacefulSnail(a) ? a : b, other = snail === a ? b : a;
    return { level: "warn",
      reason: ti("{snail} needs pH 7 or above and some hardness to keep its shell; {fish} prefers softer water. Keep pH around 7-7.5.", { snail: displayName(snail.species), fish: displayName(other.species) }),
      fix: T("Hold pH near 7-7.5 with moderate GH and KH; add crushed coral or a mineral supplement if your water is soft.") };
  }
  if (allowed && paramsOk) {
    const c = pairCaution(a, b);
    return c ? { level: "warn", reason: c, fix: pairFix(a, b) } : { level: "ok", reason: T("Temperament, adult size and water needs line up.") };
  }
  let reason: string | null = null;
  if (!tankMateAllowed(a, b)) reason = avoidReason(a, b);
  else if (!tankMateAllowed(b, a)) reason = avoidReason(b, a);
  else reason = avoidReason(a, b);
  return { level: incompatSeverity(a, b), reason: reason || "Not a recommended pairing.", fix: pairFix(a, b) };
}

const asCompat = (f: PairFish) =>
  toCompatSpecies({ ...f, name: (f as { name?: string }).name || f.species } as unknown as FishSpecies);

type PairVerdictFn = (a: PairFish, b: PairFish) => { level: string; reason: string; fix?: string };
let verdictOverride: PairVerdictFn | null = null;
export function setPairVerdictForTests(fn: PairVerdictFn | null): void { verdictOverride = fn; }

export function pairVerdict(a: PairFish, b: PairFish): { level: string; reason: string; fix?: string } {
  if (verdictOverride) return verdictOverride(a, b);
  const v = evaluate(asCompat(a), asCompat(b));
  return { level: v.unsure ? "warn" : v.level, reason: v.reason, fix: v.fix || undefined };
}

const INS_RE = {
  shrimp: /shrimp|amano|neocaridina|caridina/,
  snail: /nerite|mystery snail|ramshorn|trumpet|assassin snail|snail/,
  nerite: /nerite/,
  cory: /corydoras|cory/,
  gourami: /gourami|betta|paradise fish/,
  kuhli: /kuhli|coolie loach/,
  loach: /loach/,
  algae: /otocinclus|\boto\b|bristlenose|ancistrus|siamese algae|\bsae\b|flying fox|pleco/,
  schooler: /tetra|rasbora|danio|\bbarb\b|harlequin|pencilfish|hatchetfish|celestial pearl/,
};

export type TankInsight = { kind: string; priority: number; text: string; species: string | null };
export type InsightsCtx = { ratio?: number; bioRag?: "green" | "amber" | "red"; plants?: string };

export function speciesIs(name: string, re: RegExp): boolean {
  return re.test((name || "").toLowerCase());
}

export function findStock(stockList: StockItem[], re: RegExp): StockItem | undefined {
  return stockList.find((s) => speciesIs(s.species, re));
}

export function anyIncompatible(stockList: StockItem[]): boolean {
  for (let i = 0; i < stockList.length; i++) {
    for (let j = i + 1; j < stockList.length; j++) {
      const a = stockList[i], b = stockList[j];
      if (!a || !b) continue;
      if (pairVerdict(a.fish as PairFish, b.fish as PairFish).level !== "ok") return true;
    }
  }
  return false;
}

export function getTankInsights(stockList: StockItem[], ctx: InsightsCtx = {}): TankInsight[] {
  const out: TankInsight[] = [];
  const push = (kind: string, priority: number, text: string, species?: string) =>
    out.push({ kind, priority, text, species: species || null });
  const ratio = ctx.ratio || 0;
  const peacefulAll = stockList.every((s) => !((s.fish.aggressionLevel as string || "").toLowerCase().includes("aggressive")));
  const zb = getSwimZoneBalance(stockList);

  if (stockList.length >= 2 && ctx.bioRag === "green" && zb && zb.rank === "Balanced" && peacefulAll && ratio >= 0.35 && !anyIncompatible(stockList)) {
    push("milestone", 100, T("This tank is looking great - balanced across every zone, all fish compatible, and comfortably stocked."));
  }

  const origin = getOriginScore(stockList);
  const withOrigin = stockList.filter((s) => getOrigin(s.species)).length;
  if (origin && origin.regions.length === 1 && withOrigin >= 2) {
    const labels: Record<string, string> = { south_america: T("South America"), southeast_asia: T("Southeast Asia"), central_america: T("Central America"), africa: T("Africa"), australia: T("Australia") };
    const reg = labels[origin.regions[0]!] || origin.regions[0]!; // in range: length === 1
    push("praise", 80, ti("Nice - your whole tank is a {region} biotope. Fish from one region often share water chemistry and behaviour.", { region: reg }));
  }

  const crew = findStock(stockList, INS_RE.shrimp) || findStock(stockList, INS_RE.algae) || findStock(stockList, INS_RE.cory) || findStock(stockList, INS_RE.snail);
  if (crew && ratio >= 0.5) {
    push("praise", 72, ti("Good call on the {fish} - they help keep things tidy as your bioload climbs.", { fish: displayName(crew.species) }), crew.species);
  }

  const goodSchool = stockList.find((s) => s.fish.isShoaling && s.qty >= Math.max(6, (s.fish.minGroupSize as number) || 6));
  if (goodSchool) {
    push("praise", 64, ti("Your {fish} will school tightly at this number - schooling fish stay calmer and colour up better in a proper group.", { fish: displayName(goodSchool.species) }), goodSchool.species);
  }

  const shrimp = findStock(stockList, INS_RE.shrimp);
  if (shrimp && peacefulAll && !stockList.some((s) => s.fish.isPredator || s.fish.isFinNipper)) {
    push("praise", 46, ti("Your {fish} should be safe here - no fin-nippers or predators to bother them.", { fish: displayName(shrimp.species) }), shrimp.species);
  }

  if (zb && zb.rank === "Balanced" && stockList.length >= 2) {
    push("praise", 44, T("Top, mid and bottom all covered - the whole tank will look alive."));
  }

  if (peacefulAll && stockList.length >= 3) {
    push("praise", 40, T("Every fish here is peaceful - a calm, low-drama community."));
  }

  if (ctx.plants && ctx.plants !== "none" && stockList.length >= 1) {
    push("tip", 30, T("Your live plants will soak up some of the nitrate this stocking produces - a planted tank stays a little cleaner."));
  }

  const gourami = findStock(stockList, INS_RE.gourami);
  if (gourami) push("fact", 58, ti("{fish} are labyrinth fish - they gulp air at the surface, so leave a small gap at the top of the tank.", { fish: displayName(gourami.species) }), gourami.species);
  const nerite = findStock(stockList, INS_RE.nerite);
  if (nerite) push("fact", 56, ti("{fish} graze algae but will not breed in freshwater - so no snail population explosion.", { fish: displayName(nerite.species) }), nerite.species);
  const cory = findStock(stockList, INS_RE.cory);
  if (cory) push("fact", 54, ti("{fish} sift the substrate, so they are happiest (and keep their barbels) on soft sand.", { fish: displayName(cory.species) }), cory.species);
  const kuhli = findStock(stockList, INS_RE.kuhli);
  if (kuhli) push("fact", 52, ti("{fish} are shy and mostly nocturnal - give them hides and they will come out far more.", { fish: displayName(kuhli.species) }), kuhli.species);

  const shy = findStock(stockList, INS_RE.kuhli) || findStock(stockList, INS_RE.cory) || findStock(stockList, INS_RE.loach);
  const active = stockList.find((s) => s.fish.isShoaling && speciesIs(s.species, INS_RE.schooler) && s.qty >= 4);
  if (shy && active && shy.species !== active.species) {
    push("fact", 36, ti('Your {a} act as dither fish - their calm activity signals "all clear" and coaxes the shyer {b} out of hiding.', { a: displayName(active.species), b: displayName(shy.species) }), active.species);
  }

  return out;
}
