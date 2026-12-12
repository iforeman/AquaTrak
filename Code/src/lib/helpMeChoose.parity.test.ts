import { describe, it, expect } from "vitest"
// @ts-ignore
import * as vm from "node:vm"
// @ts-ignore
import { readFileSync, readdirSync } from "node:fs"
import { setupCatalog, type FishSpecies } from "./catalog"
import {
  rank,
  scaleStock,
  kitFor,
  buildFbn,
  type Setup,
  type Answers,
  type Fbn,
} from "./helpMeChoose"
import fishJson from "../data/vendor/fish.json"
import slugMap from "../data/vendor/slugMap.json"

const AQ_SRC: string =
  (globalThis as any).process?.env?.AQUATIC_SOURCE ??
  "/Volumes/Ians_Data-Fast_Disk/Users/Ian_Ext/Local-Project/superceeded/appaquatic-aquatrak/source/app-aquatic.com"

const sets = setupCatalog() as Setup[]
const fbn: Fbn = buildFbn(fishJson as unknown as FishSpecies[])

function loadVendor(): {
  rank: (a: any) => any[]
  kitFor: (s: any, l: number) => string[]
  scaleStock: (s: any, litres: number) => { stock: any[]; ratio: number }
} | null {
  try {
    const file = readdirSync(AQ_SRC).find((n: string) =>
      /^help-me-choose/.test(n) && /hmc4/i.test(n),
    )
    if (!file) return null
    let src = readFileSync(AQ_SRC + "/" + file, "utf8")
    const cut = src.indexOf("if (document.readyState")
    if (cut > 0) src = src.slice(0, cut)
    src +=
      "\nwindow.__hmc={rank:(a)=>rank(a),scaleStock:(s,l)=>scaleStock(s,l),setups:()=>SETUPS," +
      "kitFor:(s,l)=>{var c={};for(var k in s)c[k]=s[k];c._litres=l;return kitFor(c);}};" +
      "\n})();"

    const sandbox: any = {
      window: {},
      document: { getElementById: () => null },
      console,
      JSON,
      Math,
      Array,
      Object,
      Number,
      String,
      RegExp,
      isNaN,
      isFinite,
      parseInt,
      parseFloat,
      setTimeout,
    }
    sandbox.window = sandbox
    vm.createContext(sandbox)

    sandbox.window.TANK_SETUPS = sets
    sandbox.window.SPECIES_SLUG_MAP = slugMap as Record<string, string>
    sandbox.window.STOCKING_DATA = { fish: fishJson as unknown[], plants: [] }

    vm.runInContext(src, sandbox, { filename: "hmc-vendor.js" })
    const eng = sandbox.window.__hmc
    return eng ? eng : null
  } catch {
    return null
  }
}

const ENG = loadVendor()
if (!ENG) console.warn(`helpMeChoose parity SKIPPED: vendor source not found at ${AQ_SRC} (set AQUATIC_SOURCE)`)

const VENDOR_VERSION = "20260629-hmc4"

describe.skipIf(!ENG)(`helpMeChoose parity vs vendor ${VENDOR_VERSION}`, () => {
  it("port reproduces vendor rank() ordering for every setup (14)", () => {
    for (const s of sets) {
      const vendorAns = {
        litres: s.litres,
        experience: s.experience,
        maintenance: s.maintenance,
        cost: s.cost, // vendor reads ans.cost
        style: s.style,
      }
      const portAns: Answers = {
        litres: s.litres,
        experience: s.experience,
        maintenance: s.maintenance,
        budget: s.cost, // port reads a.budget (same value)
        style: s.style,
      }
      const vendorOrder = (ENG?.rank(vendorAns) as any[]).map((r) => r.st.id)
      const portOrder = rank(sets, fbn, portAns, portAns.litres).map((r) => r.setup.id)
      expect(portOrder).toEqual(vendorOrder)
    }
  })

  it("port scaleStock() matches vendor scaleStock() for every setup", () => {
    for (const s of sets) {
      const port = scaleStock(s, s.litres, fbn)
      const vendor = (ENG?.scaleStock(s, s.litres) as any) || { stock: [], ratio: 0 }
      expect(port.scaled).toEqual(vendor.stock)
      expect(port.ratio).toBeCloseTo(vendor.ratio, 5)
    }
  })

  it("top-ranked setup scores highest for at least one answer set", () => {
    const a: Answers = { litres: 125, experience: "Intermediate", maintenance: "Weekly", budget: "Budget", style: "Community" }
    const vendorAns = { ...a, cost: a.budget }
    const vendorRanks = ENG?.rank(vendorAns) as any[]
    const portRanks = rank(sets, fbn, a, a.litres)
    expect(portRanks.length).toBeGreaterThan(0)
    expect(vendorRanks.length).toBeGreaterThan(0)
    expect(portRanks[0]!.score).toBeGreaterThanOrEqual(portRanks[portRanks.length - 1]!.score - 1e-9)
    expect(vendorRanks[0].sc).toBeGreaterThanOrEqual(vendorRanks[vendorRanks.length - 1].sc - 1e-9)
  })
})

describe.skipIf(!ENG)("helpMeChoose full sweep", () => {
  const EXP = ["beginner", "intermediate", "advanced"], MNT = ["low", "medium", "high"];
  const COST = ["budget", "premium"], STYLE = ["species", "centerpiece", "community"];
  const LITRES = Array.from({ length: 97 }, (_, i) => 20 + i * 5);

  it("rank(): same order and scores for 54 answer sets x 97 sizes", () => {
    for (const experience of EXP) for (const maintenance of MNT) for (const cost of COST) for (const style of STYLE)
      for (const litres of LITRES) {
        const v = (ENG as any).rank({ litres, experience, maintenance, cost, style }).map((r: any) => [r.st.id, r.sc]);
        const p = rank(sets, fbn, { litres, experience, maintenance, budget: cost, style } as Answers, litres)
          .map((r: any) => [r.setup.id, r.score]);
        expect(p, `${experience}/${maintenance}/${cost}/${style}/${litres}L`).toEqual(v);
      }
  }, 60_000);

  it("scaleStock() and kitFor(): every setup at every size", () => {
    for (const s of sets) for (const litres of LITRES) {
      const v = (ENG as any).scaleStock(s, litres), p = scaleStock(s, litres, fbn);
      expect(p.scaled, `${s.id} ${litres}L stock`).toEqual(v.stock);
      expect(p.ratio, `${s.id} ${litres}L ratio`).toBeCloseTo(v.ratio, 9);
      expect(kitFor(s, litres), `${s.id} ${litres}L kit`).toEqual((ENG as any).kitFor(s, litres));
    }
  });
});
