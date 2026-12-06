import hardnessJson from "../data/aquadex/hardness.json";
import type { FishSpecies } from "./catalog";

export type Level = "ok" | "warn" | "bad" | "unknown"; // "unknown" reserved for UNSURE (used by checkPair)

export interface CompatSpecies {
  name?: string;
  species?: string;
  maxSizeCm?: number | null;
  tempMinC?: number | null;
  tempMaxC?: number | null;
  phMin?: number | null;
  phMax?: number | null;
  temperament?: string;
  isPredator?: boolean;
  isFinNipper?: boolean;
  group?: string;             // e.g. "fish-betta","invertebrate","shrimp","snail","crayfish",...
  swimZone?: string;          // "top" | "middle" | "bottom" | "all"
  minGroupSize?: number | null;
  maxGroupSize?: number | null;
  warningNotes?: string | null;  // read for land crabs that need a paludarium
}

export const toCompatSpecies = (f: FishSpecies): CompatSpecies => ({
  name: f.name, maxSizeCm: f.maxSizeCm, tempMinC: f.tempMinC, tempMaxC: f.tempMaxC, phMin: f.phMin, phMax: f.phMax,
  temperament: f.temperament, isPredator: f.isPredator, isFinNipper: f.isFinNipper, group: f.group || undefined,
  swimZone: f.swimZone || undefined, minGroupSize: f.minGroupSize, maxGroupSize: f.maxGroupSize, warningNotes: f.warningNotes,
});

export interface PairResult {
  level: Level;
  unsure: boolean;
  reason: string;
  fix?: string;
  notes: string[];
  reasons: string[];
}

const lc = (v: string | null | undefined): string =>
  String(v ?? "").toLowerCase().trim();
const nm = (f: CompatSpecies): string => f.species || f.name || "";
const cm = (f: CompatSpecies): number | null => {
  const v = Number(f.maxSizeCm);
  return isFinite(v) && v > 0 ? v : null;
};
const grp = (f: CompatSpecies): string => lc(f.group);
const known = (t: string): boolean => !!t && t !== "varies";

const INVERT_GROUPS: Record<string, boolean> = { "invert-crustacean": true, "invert-snail": true, "crab": true };
const isSnail = (f: CompatSpecies): boolean => grp(f) === "invert-snail";
export const isShrimpy = (f: CompatSpecies): boolean =>
  grp(f) === "invert-crustacean" && !/crayfish|lobster|crab/i.test(lc(nm(f)));

const BOTIID = /clown loach|yoyo|zebra loach|skunk loach|redtail loach|polka-dot loach|bengal loach|tiger loach|weather loach|dojo/i;
const GENTLE_LOACH = /kuhli|khuli|pangio|hillstream|butterfly loach|borneo|saddle-back|java loach|horseface/i;
const smallMouthed = (f: CompatSpecies): boolean =>
  /kuhli|khuli|pangio|hillstream|butterfly loach|borneo|saddle-back|java loach|horseface|cory|corydoras|aspidoras|otocinclus|bristlenose|ancistrus/i.test(lc(nm(f))) ||
  grp(f) === "pleco" || grp(f) === "suckermouth";
const isInvert = (f: CompatSpecies): boolean => !!INVERT_GROUPS[grp(f)] || /shrimp|snail|nerite|crab|crayfish|lobster/i.test(lc(nm(f)));
const isAssassin = (f: CompatSpecies): boolean => /assassin/i.test(lc(nm(f)));
const isAmano = (f: CompatSpecies): boolean => /amano|multidentata/i.test(lc(nm(f)));
const needsLand = (f: CompatSpecies): boolean =>
  /requires land|land area|land access|semi-terrestrial|primarily terrestrial|best in paludarium|paludarium setup required/i.test(String(f.warningNotes ?? ""));
const isCrusher = (f: CompatSpecies): boolean => {
  if (/crayfish|lobster|assassin/i.test(lc(nm(f)))) return true;
  const g = grp(f);
  if (g === "puffer" || g === "crab") return true;
  if (g === "loach") return BOTIID.test(lc(nm(f))) && !GENTLE_LOACH.test(lc(nm(f)));
  return false;
};

const EDITORIAL_FIN_NIPPERS: Record<string, boolean> = {
  "Buenos Aires Tetra": true, "Serpae Tetra": true, "Black Skirt Tetra": true,
  "Black Widow Tetra": true, "Red Eye Tetra": true, "Silver Tip Tetra": true,
  "Colombian Tetra": true,
};
const finNipRisk = (f: CompatSpecies): boolean =>
  !!f.isFinNipper || !!EDITORIAL_FIN_NIPPERS[nm(f)];

const isLongFinned = (f: CompatSpecies): boolean => {
  const g = grp(f);
  if (g === "betta" || g === "gourami") return true;
  return /betta|guppy|angelfish|discus|veiltail|halfmoon|fancy goldfish/i.test(lc(nm(f)));
};

export const aggression = (f: CompatSpecies): number | null => {
  if (f.isPredator) return 2;
  const t = lc(f.temperament);
  if (!known(t)) return null;
  if (/mildly territorial|territorial when breeding|territorial when spawning/.test(t)) return 1;
  if (t.indexOf("peaceful") > -1 && t.indexOf("territorial") > -1) return 1;
  if (t.indexOf("semi-aggressive") > -1) return 1;
  if (/aggressive|predator|predatory|territorial/.test(t)) return 2;
  if (t.indexOf("peaceful") > -1) return 0;
  return null;
};

export const overlap = (aLo: number, aHi: number, bLo: number, bHi: number): number | null => {
  if ([aLo, aHi, bLo, bHi].some((v) => v == null || !isFinite(v))) return null;
  return Math.min(aHi, bHi) - Math.max(aLo, bLo);
};

interface Note {
  level: "ok" | "warn" | "bad" | "unsure";
  title: string;
  detail?: string;
  rule?: string;
}

type CheckResult = Note | null;

const note = (
  title: string,
  level: 0 | 1 | 2 | 3,
  detail?: string,
  rule?: string, // human-readable rule description, surfaced in the UI
): Note => ({ title, level: level === 0 ? "ok" : level === 1 ? "warn" : level === 2 ? "bad" : "unsure", detail, rule });

const checkJoke = (_a: CompatSpecies, b: CompatSpecies): CheckResult => {
  const isJoke = (n: string) => /great white shark|blue whale/i.test(n);
  if (isJoke(nm(b))) {
    return note(
      `${nm(b)} is not an aquarium species`,
      2,
      `${nm(b)} is a marine creature far too large to keep in a home aquarium.`,
      "Joke species filter",
    );
  }
  return null;
};

const checkTemperature = (a: CompatSpecies, b: CompatSpecies): CheckResult => {
  const aMin = a.tempMinC, aMax = a.tempMaxC, bMin = b.tempMinC, bMax = b.tempMaxC;
  if (aMin == null || aMax == null || bMin == null || bMax == null ||
      !isFinite(aMin) || !isFinite(aMax) || !isFinite(bMin) || !isFinite(bMax)) {
    return note("Temperature data incomplete", 3,
      `Cannot assess temperature overlap — ${aMax == null || aMin == null ? nm(a) : nm(b)} has missing temperature range.`,
      "Temperature data");
  }
  const overlap =
    Math.min(aMax, bMax) - Math.max(aMin, bMin); // raw width (can be 0 or negative)
  if (overlap < 0) {
    return note(
      `${nm(a)} and ${nm(b)} cannot coexist`,
      2,
      `${nm(a)} wants ${aMin}–${aMax}°C and ${nm(b)} wants ${bMin}–${bMax}°C: their temperature ranges do not overlap.`,
      "Temperature incompatibility",
    );
  }
  if (overlap < 2) {
    return note(
      `${nm(a)} and ${nm(b)} have a narrow temperature overlap`,
      1,
      `${nm(a)} wants ${aMin}–${aMax}°C and ${nm(b)} wants ${bMin}–${bMax}°C: only a ${overlap}°C overlap — keep a tight heater or don't pair.`,
      "Narrow temperature overlap",
    );
  }
  return note(
    `${nm(a)} and ${nm(b)} share a temperature range`,
    0,
    `${nm(a)} wants ${aMin}–${aMax}°C and ${nm(b)} wants ${bMin}–${bMax}°C: a ${overlap}°C overlap is sufficient.`,
    "Temperature compatibility",
  );
};

const checkPH = (a: CompatSpecies, b: CompatSpecies): CheckResult => {
  const aMin = a.phMin, aMax = a.phMax, bMin = b.phMin, bMax = b.phMax;
  if (aMin == null || aMax == null || bMin == null || bMax == null ||
      !isFinite(aMin) || !isFinite(aMax) || !isFinite(bMin) || !isFinite(bMax)) {
    return note("pH data incomplete", 3,
      `Cannot assess pH overlap — ${aMax == null || aMin == null ? nm(a) : nm(b)} has missing pH range.`,
      "pH data");
  }
  const out = Math.max(aMin, bMin) - Math.min(aMax, bMax); // 0 => overlap, >0 => gap
  if (out > 0.35) {
    return note(
      `${nm(a)} and ${nm(b)} need very different pH`,
      2,
      `${nm(a)} wants pH ${aMin}–${aMax} and ${nm(b)} wants pH ${bMin}–${bMax}: a ${out.toFixed(2)} gap is too large for one tank.`,
      "Water parameter mismatch",
    );
  }
  return note(
    `${nm(a)} and ${nm(b)} share a pH range`,
    0,
    `${nm(a)} wants pH ${aMin}–${aMax} and ${nm(b)} wants pH ${bMin}–${bMax}.`,
    "Water parameter compatibility",
  );
};

const checkPredation = (a: CompatSpecies, b: CompatSpecies): CheckResult => {
  const sa = cm(a), sb = cm(b);
  if (sa == null || sb == null || sa === sb) return null; // no sizes, or equal size: no predation risk
  const [eats, prey] = sa > sb ? [a, b] : [b, a];
  const big = Math.max(sa, sb), small = Math.min(sa, sb), ratio = big / small;
  if (isInvert(eats) && !isCrusher(eats)) return null;
  const bigG = grp(eats);
  if ((bigG === "loach" || smallMouthed(eats)) && !(eats.isPredator || aggression(eats) === 2)) {
    return note(
      `${nm(eats)} is far larger but not a threat`,
      0,
      `${nm(eats)} grows to ${big} cm vs ${nm(prey)}'s ${small} cm, but its small mouth means it is not a predation risk.`,
      "Non-threating size gap",
    );
  }
  const flagged = !!(eats.isPredator || aggression(eats) === 2);
  if (ratio >= 3.5) {
    return note(
      `${nm(eats)} can eat ${nm(prey)}`,
      2,
      `${nm(eats)} grows to ${big} cm and ${nm(prey)} to ${small} cm — a ${ratio.toFixed(2)}× ratio; the smaller species is at genuine feeding-bite risk.`,
      "Predation-by-size ratio ≥ 3.5",
    );
  }
  if (flagged && ratio >= 2.5) {
    return note(
      `${nm(prey)} is at risk from ${nm(eats)}`,
      2,
      `${nm(eats)} grows to ${big} cm, ${ratio.toFixed(2)}× the size of ${nm(prey)}, and is predatory or aggressive — the size gap blocks the pair.`,
      "Predator size ratio",
    );
  }
  if (ratio >= 2) {
    return note(
      `${nm(prey)} is at some risk from ${nm(eats)}`,
      1,
      `${nm(eats)} grows to ${big} cm vs ${nm(prey)}'s ${small} cm — a ${ratio.toFixed(2)}× ratio warrants closer watching.`,
      "Size ratio ≥ 2",
    );
  }
  return null; // ratio < 2, no concern either way in this check
};

const checkInvertebrate = (a: CompatSpecies, b: CompatSpecies): CheckResult => {
  for (const [eater, inv] of [[a, b], [b, a]] as [CompatSpecies, CompatSpecies][]) {
    if (isCrusher(eater) && !isAssassin(eater) && isInvert(inv) && !isCrusher(inv)) {
      return note(
        `${nm(eater)} will eat or harass ${nm(inv)}`,
        2,
        `${nm(eater)} eats ${isSnail(inv) ? "snails" : "shrimp and other small invertebrates"} (puffers, crabs, crayfish and botiid loaches such as clown and yoyo loaches all do), so ${nm(inv)} is not safe with it.`,
        "Crusher vs invertebrate",
      );
    }
  }
  return null;
};

const checkBoisterous = (a: CompatSpecies, b: CompatSpecies): CheckResult => {
  const pushy = (f: CompatSpecies) => aggression(f) === 2 || f.isPredator;
  for (const [big, small] of [[a, b], [b, a]] as [CompatSpecies, CompatSpecies][]) {
    const s = cm(big), t = cm(small);
    if (pushy(big) && isLongFinned(small) && s != null && t != null && t > 0 && s / t >= 1.5) {
      return note(
        `${nm(big)} is boisterous and may nip ${nm(small)}`,
        2,
        `${nm(big)} is aggressive and ${nm(small)} has long, delicate fins at a ${((s / t)).toFixed(2)}× size ratio — a genuine nipping/chasing risk.`,
        "Boisterous vs delicate fins",
      );
    }
  }
  return null;
};

const checkFinNipping = (a: CompatSpecies, b: CompatSpecies): CheckResult => {
  let worst: Note | null = null;
  for (const [nipper, victim] of [[a, b], [b, a]] as [CompatSpecies, CompatSpecies][]) {
    if (!finNipRisk(nipper)) continue;
    if (isLongFinned(victim)) {
      worst = note(
        `${nm(nipper)} will shred ${nm(victim)}'s fins`,
        2,
        `${nm(nipper)} is a known fin-nipper and ${nm(victim)} has long, flowing fins — the pairing is not recommended.`,
        "Fin-nipping × long fins",
      );
    } else if (!worst) {
      worst = note(
        `${nm(nipper)} is a known fin-nipper`,
        1,
        `${nm(nipper)} may nip the fins of tankmates; keep only with robust-finned species.`,
        "Fin-nipping caution",
      );
    }
  }
  return worst;
};

const checkTemperament = (a: CompatSpecies, b: CompatSpecies): CheckResult => {
  const pa = aggression(a), pb = aggression(b);
  if (pa === 2 && pb === 2) {
    return note(
      `${nm(a)} and ${nm(b)} are both aggressive`,
      2,
      `Both ${nm(a)} and ${nm(b)} are aggressive/territorial; pairing them invites constant fighting.`,
      "Aggression × aggression",
    );
  }
  return null;
};

const isGoldfish = (f: CompatSpecies): boolean => /goldfish|shubunkin|moche/i.test(lc(nm(f))) || grp(f) === "goldfish";
const checkGoldfish = (a: CompatSpecies, b: CompatSpecies): CheckResult => {
  const ga = isGoldfish(a), gb = isGoldfish(b);
  if (ga && gb) return note(`${nm(a)} and ${nm(b)} are both goldfish`, 0, `Coldwater — keep them together, not with tropicals.`, "Goldfish pairing");
  if (!ga && !gb) return null;
  return note(
    `Goldfish do not mix with tropicals`,
    2,
    `Goldfish are coldwater and grow very large; ${nm(ga ? a : b)} should not be kept with the tropical ${nm(ga ? b : a)}.`,
    "Goldfish vs tropical",
  );
};

const checkSwimZone = (a: CompatSpecies, b: CompatSpecies): CheckResult => {
  const za = a.swimZone ? lc(a.swimZone) : null;
  const zb = b.swimZone ? lc(b.swimZone) : null;
  if (za == null || zb == null) return null; // cannot determine — skip
  if (za !== zb) return note(`${nm(a)} and ${nm(b)} use different swim-zones`, 0, `${nm(a)} uses the ${za} zone and ${nm(b)} the ${zb} zone — they coexist well.`, "Swim-zone match");
  return note(`${nm(a)} and ${nm(b)} share the ${za} swim-zone`, 1, `Both use the ${za} zone; add structure / plants to give each its own space.`, "Swim-zone overlap");
};

type Hard = { ghMin?: number; ghMax?: number; ghSource?: string; khMin?: number; khMax?: number; khSource?: string };
const HARDNESS = (hardnessJson as { species: Record<string, Hard> }).species;
export const keepingGuideHardness = (name: string, k: "gh" | "kh"): [number, number] | null => {
  const h = HARDNESS[name], lo = h?.[`${k}Min`], hi = h?.[`${k}Max`];
  return h?.[`${k}Source`] === "keeping guide" && lo != null && hi != null ? [lo, hi] : null;
};
const hardRange = (f: CompatSpecies, k: "gh" | "kh") => keepingGuideHardness(nm(f), k);
const checkHardness = (a: CompatSpecies, b: CompatSpecies): CheckResult => {
  for (const k of ["gh", "kh"] as const) {
    const ra = hardRange(a, k), rb = hardRange(b, k);
    if (!ra || !rb) continue;
    const gap = Math.max(ra[0], rb[0]) - Math.min(ra[1], rb[1]);
    if (gap > 0) {
      return note(
        `${nm(a)} and ${nm(b)} need different water hardness`,
        1,
        `${nm(a)} wants ${k.toUpperCase()} ${ra[0]}–${ra[1]} d${k.toUpperCase()} and ${nm(b)} wants ${rb[0]}–${rb[1]}: a ${gap} d${k.toUpperCase()} gap, so one of them lives outside its range. Snails need hard water for their shells; bee shrimp need soft water.`,
        "Hardness mismatch",
      );
    }
  }
  return null;
};

const checkLand = (a: CompatSpecies, b: CompatSpecies): CheckResult => {
  if (needsLand(a) === needsLand(b)) return null;
  const [land, other] = needsLand(a) ? [a, b] : [b, a];
  return note(
    `${nm(land)} needs a paludarium`,
    1,
    `${nm(land)} lives mostly on land and needs a paludarium with a land area, a secure lid and only shallow water. ${nm(other)} would have to live in that small water section; plan the setup around ${nm(land)} first.`,
    "Paludarium species",
  );
};

const checkSnailHunter = (a: CompatSpecies, b: CompatSpecies): CheckResult => {
  if (isAssassin(a) === isAssassin(b)) return null;
  const [hunter, other] = isAssassin(a) ? [a, b] : [b, a];
  if (isSnail(other) || /snail|nerite/i.test(lc(nm(other)))) {
    return note(`${nm(hunter)} may eat small or young ${nm(other)}`, 1,
      `Assassin snails hunt other snails. Large adult nerite, mystery and rabbit snails are usually safe, but small, young or weak ones are at risk, and eggs or babies won't survive.`,
      "Snail hunter");
  }
  if (isShrimpy(other)) {
    return note(`${nm(hunter)} rarely bothers adult ${nm(other)}`, 1,
      `Adult shrimp are usually safe with assassin snails, which may occasionally take a weak or freshly moulted shrimplet.`,
      "Snail hunter and shrimp");
  }
  return null;
};

const checkYoungShrimp = (a: CompatSpecies, b: CompatSpecies): CheckResult => {
  for (const [fish, shrimp] of [[a, b], [b, a]] as [CompatSpecies, CompatSpecies][]) {
    if (!isInvert(fish) && isShrimpy(shrimp) && !isAmano(shrimp)) {
      return note(`Young ${nm(shrimp)} may be eaten by ${nm(fish)}`, 1,
        `Adult shrimp are usually safe with small peaceful fish, but shrimplets and freshly moulted shrimp can be eaten by almost any fish. Dense moss, plants and wood lower the risk; a shrimp-only tank keeps a breeding colony safest.`,
        "Young shrimp at risk");
    }
  }
  return null;
};

const checkBetta = (a: CompatSpecies, b: CompatSpecies): CheckResult => {
  for (const [betta, shrimp] of [[a, b], [b, a]] as [CompatSpecies, CompatSpecies][]) {
    if (!/betta/i.test(nm(betta)) || !isShrimpy(shrimp)) continue;
    return isAmano(shrimp)
      ? note(`Adult ${nm(shrimp)} usually cope with ${nm(betta)} given cover`, 1,
        `Some bettas still hunt them. Add dense plants and wood, and separate them if the betta chases the shrimp.`, "Betta with shrimp")
      : note(`${nm(betta)} may hunt adult ${nm(shrimp)}`, 1,
        `Many bettas eat dwarf shrimp of any size, while some ignore them. Try it only in a densely planted tank with a back-up plan for the shrimp.`, "Betta with shrimp");
  }
  return null;
};

const CHECKS = [
  checkJoke,
  checkTemperature,
  checkPH,
  checkPredation,
  checkInvertebrate,
  checkBoisterous,
  checkFinNipping,
  checkTemperament,
  checkGoldfish,
  checkSwimZone,
  checkHardness,
  checkLand,
  checkSnailHunter,
  checkYoungShrimp,
  checkBetta,
];

const SEVERITY: Record<Note["level"], number> = { bad: 2, warn: 1, ok: 0, unsure: 3 };

export interface Verdict {
  level: Level;
  unsure: boolean;
  reason: string;
  fix?: string;
  notes: { sev: number; title: string; detail?: string }[];
}

const NOTE_SEV = { ok: 0, warn: 1, bad: 2, unsure: 3 } as const;

export const evaluate = (a: CompatSpecies, b: CompatSpecies): Verdict => {
  const collected: Note[] = [];
  for (const check of CHECKS) {
    const r = check(a, b);
    if (r) collected.push(r);
  }
  let best: Note = { level: "ok", title: "No issues found", detail: "" };
  for (const n of collected) if (SEVERITY[n.level] >= SEVERITY[best.level]) best = n;
  const unsure = best.level === "unsure";
  const level: Level = unsure ? "bad" : (best.level as Exclude<Level, "unknown">);
  const detail = best.detail || "";
  return {
    level,
    unsure,
    reason: best.title,
    fix: detail,
    notes: collected.map((n) => ({ sev: NOTE_SEV[n.level], title: n.title, detail: n.detail })),
  };
};

export const sameSpecies = (f: CompatSpecies): Verdict => {
  if (/great white shark|blue whale/i.test(lc(nm(f)))) {
    return { level: "bad", unsure: false, reason: `${nm(f)} is not an aquarium species`, fix: `${nm(f)} is a marine creature far too large to keep in a home aquarium.`, notes: [] };
  }
  const min = f.minGroupSize;
  const max = f.maxGroupSize;
  if (min == null && max == null) {
    const ag = aggression(f);
    if (ag === 2) {
      return { level: "warn", unsure: false, reason: `${nm(f)} may fight with tankmates`, fix: `${nm(f)} is aggressive — watch for aggression or keep alone.`, notes: [] };
    }
    return { level: "ok", unsure: false, reason: `No conflict keeping more than one ${nm(f)}.`, fix: `${nm(f)} is a peaceful, social species.`, notes: [] };
  }
  if (min === 1 && max === 1) {
    return { level: "bad", unsure: false, reason: `${nm(f)} is solitary`, fix: `Keep only one ${nm(f)} — it is a solitary species and will fight other ${lc(nm(f))}.`, notes: [] };
  }
  if (min != null && min > 1) {
    return { level: "ok", unsure: false, reason: `${nm(f)} needs a group`, fix: `Keep at least ${min} ${lc(nm(f))} — a schooler that thrives in groups.`, notes: [] };
  }
  const ag = aggression(f);
  if (ag === 2) {
    return { level: "warn", unsure: false, reason: `${nm(f)} may fight with tankmates`, fix: `${nm(f)} is aggressive — watch for aggression or keep alone.`, notes: [] };
  }
  return { level: "ok", unsure: false, reason: `No conflict keeping more than one ${nm(f)}.`, fix: `${nm(f)} is a peaceful, social species.`, notes: [] };
};

export const checkPair = (a: CompatSpecies, b: CompatSpecies): PairResult => {
  const verdict = evaluate(a, b);
  const level: Level = verdict.unsure ? "unknown" : verdict.level;
  const reasons: string[] = verdict.notes.length
    ? verdict.notes.map((n) => n.title)
    : [verdict.reason];
  return { level, unsure: verdict.unsure, reason: verdict.reason, fix: verdict.fix, notes: reasons, reasons };
};
