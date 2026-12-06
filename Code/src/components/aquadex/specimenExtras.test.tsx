import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

vi.mock("../../lib/repos/specimenExtras", async (orig) => {
  const actual = await orig<typeof import("../../lib/repos/specimenExtras")>();
  return { ...actual, specimenExtrasRepo: { listPhotos: vi.fn(async () => []), addPhoto: vi.fn(), removePhoto: vi.fn(), getEdits: vi.fn(async () => ({})), saveEdits: vi.fn(), clearEdits: vi.fn() } };
});

import { SpecimenGallery, SpecimenEditForm, SpecimenEditButton, PHOTO_ACCEPT, editsKey, photosKey } from "./SpecimenExtras";
import { specimenPhotoMeta, parseEdits } from "../../lib/repos/specimenExtras";
import type { Specimen } from "../../lib/aquadex/specimen";
import spotlight from "./SpecimenSpotlight.tsx?raw";
import repo from "../../lib/repos/specimenExtras.ts?raw";
import rust from "../../../src-tauri/src/image_store.rs?raw";
import librs from "../../../src-tauri/src/lib.rs?raw";
import migration from "../../../src-tauri/migrations/0023_specimen_extras.sql?raw";
import cargo from "../../../src-tauri/Cargo.toml?raw";

const BASE = {
  slug: "java-fern", category: "plant", origin: "plants", name: "Java Fern", binomial: "Microsorum pteropus", family: null,
  order: null, waterTypes: ["freshwater"], maxSizeCm: 30, groupMin: null, minTankL: null, diet: null, temperamentLabel: null,
  easeLabel: "Beginner", careStars: 1, temperamentStars: null, placement: "Mid-ground", co2: false, lighting: "Low",
  growthRate: "Slow", personality: [], careTips: [], ph: { min: 6, max: 7.5 }, tempC: { min: 18, max: 28 }, gh: null, kh: null,
  sg: null, habitat: null, appearance: null, otherNames: [], texts: [],
} as Specimen;
const FISH = { ...BASE, slug: "neon", category: "fish", origin: "catalogue", name: "Neon", placement: null, lighting: null, growthRate: null } as Specimen;

const wrap = (node: React.ReactNode) =>
  renderToStaticMarkup(<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>);

describe("more pictures", () => {
  it("offers Add a picture for JPEG, PNG or WebP and says it is saved as WebP", () => {
    const h = wrap(<SpecimenGallery specimen={BASE} />);
    expect(h).toContain('aria-label="More pictures of Java Fern"');
    expect(h).toContain("Add a picture");
    expect(h).toContain(`accept="${PHOTO_ACCEPT}"`);
    expect(PHOTO_ACCEPT).toBe("image/jpeg,image/png,image/webp");
    expect(h).toContain("saved as a WebP up to 2560 px");
    expect(h).toContain("the first one you add fills the portrait"); // 24-issues-05: no photo yet
  });

  it("sends the raw picture to the Rust command with a UTF-8 safe x-meta header", () => {
    expect(repo).toContain('invoke<string>("add_specimen_photo", new Uint8Array(buf)');
    const meta = specimenPhotoMeta("java-fern", "Façade & leaf", "2026-11-13T10:00:00Z");
    expect(JSON.parse(decodeURIComponent(meta))).toEqual({ slug: "java-fern", caption: "Façade & leaf", created_at: "2026-11-13T10:00:00Z", sex: null });
    expect(meta).not.toMatch(/[ &ç]/);
  });

  it("Rust converts to WebP (capped at 2560 px), stores it content-addressed and adds the row", () => {
    expect(rust).toContain("pub const SPECIMEN_PHOTO_MAX: u32 = 2560;");
    expect(rust).toContain("WebPEncoder::new_lossless");
    expect(rust).toContain('image_rel_path(&webp, "webp")');
    expect(rust).toContain("INSERT INTO specimen_photos (slug, photo_path, caption, created_at, sex)");
    expect(librs).toContain("image_store::add_specimen_photo,");
    expect(librs).toContain('include_str!("../migrations/0023_specimen_extras.sql")');
    expect(cargo).toMatch(/^image = \{ version = "0\.25", default-features = false, features = \["jpeg", "png", "webp"\] \}$/m);
    expect(migration).toContain("CREATE TABLE IF NOT EXISTS specimen_photos");
    expect(migration).toContain("CREATE TABLE IF NOT EXISTS specimen_edits");
  });
});

describe("editing any species", () => {
  it("the form shows a plant's own fields with the current values, Save, Reset to original, Back", () => {
    const h = renderToStaticMarkup(<SpecimenEditForm base={BASE} edits={{ lighting: "Medium" }} onSave={() => {}} onReset={() => {}} onCancel={() => {}} />);
    for (const l of ["Name", "Scientific name", "Placement", "Light", "Growth", "Max size (cm)", "pH min", "Temperature (°C) max", "Care level", "My notes"]) {
      expect(h).toContain(`>${l}</span>`);
    }
    expect(h).toContain('value="Medium"'); // the edit, not the catalogue's Low
    expect(h).not.toContain(">Diet</span>");
    expect(h).not.toContain(">GH (°dGH) min</span>");
    for (const b of [">Save</button>", ">Reset to original</button>", ">Back</button>"]) expect(h).toContain(b);
    expect(h).toContain("grid grid-cols-2 gap-2 lg:grid-cols-4"); // 24-issues-05: 4 columns
  });

  it("a fish gets diet, temperament, group, tank and the hardness ranges instead", () => {
    const h = renderToStaticMarkup(<SpecimenEditForm base={FISH} edits={{}} onSave={() => {}} onReset={() => {}} onCancel={() => {}} />);
    for (const l of ["Diet", "Temperament", "Group of at least", "Minimum tank (litres)", "GH (°dGH) min", "KH (°dKH) max", "Specific gravity min"]) {
      expect(h).toContain(`>${l}</span>`);
    }
    expect(h).not.toContain(">Placement</span>");
  });

  it("Edit is a button on the page; the dialog only mounts when opened", () => {
    const h = wrap(<SpecimenEditButton slug="neon" base={FISH} />);
    expect(h).toContain(">Edit</button>");
    expect(h).not.toContain("Reset to original");
  });

  it("stored edits are read defensively", () => {
    expect(parseEdits('{"name":"x"}')).toEqual({ name: "x" });
    for (const bad of [null, "", "[1]", "nope", "3"]) expect(parseEdits(bad)).toEqual({});
  });
});

describe("the spotlight", () => {
  it("lays the edits over catalogue, plant and AquaDex species, not My species", () => {
    expect(editsKey("x")).toEqual(["aquadex-spotlight", "edits", "x"]);
    expect(photosKey("x")).toEqual(["specimen-photos", "x"]);
    expect(spotlight).toContain('const editable = !!entry && entry.origin !== "mine";');
    expect(spotlight).toContain("applyEdits(base, edits)");
  });

  it("shows the pictures under the card and Edit (or My species' Edit / Delete) in the tank section", () => {
    expect(spotlight).toContain("<SpecimenGallery specimen={specimen} />");
    expect(spotlight).toContain('origin === "mine" ? <MySpeciesActions name={name} /> : base ? <SpecimenEditButton slug={slug} base={base} /> : null');
  });
});
