export type StyleId = "drafting" | "aquatrak" | "lab" | "tidemark";
export type Accent = "periwinkle" | "mint" | "lime" | "amber";
export type Mode = "light" | "dark" | "system";
export type Appearance = { style: StyleId; mode: Mode; accent: Accent };

export type Palette = { id: string; name: string; style: StyleId; mode: "light" | "dark" };

export const STYLES: { id: StyleId; name: string; blurb: string }[] = [
  { id: "drafting", name: "AquaTrak Drafting", blurb: "Drafting grid, ink outlines, top bar" },
  { id: "aquatrak", name: "AquaTrak Slate", blurb: "Clean slate, sidebar" },
  { id: "lab", name: "AquaTrak Lab", blurb: "Graph paper, ink outlines, top bar" },
  { id: "tidemark", name: "Tidemark", blurb: "Grey plates, graphite rail" },
];

export const ACCENTS: { id: Accent; label: string }[] = [
  { id: "periwinkle", label: "Periwinkle" },
  { id: "mint", label: "Mint" },
  { id: "lime", label: "Lime" },
  { id: "amber", label: "Amber" },
];

export const PALETTES: Palette[] = [
  { id: "aquatrak-light", name: "AquaTrak Slate light", style: "aquatrak", mode: "light" },
  { id: "aquatrak-dark", name: "AquaTrak Slate dark", style: "aquatrak", mode: "dark" },
  { id: "lab-light", name: "AquaTrak Lab light", style: "lab", mode: "light" },
  { id: "lab-dark", name: "AquaTrak Lab dark", style: "lab", mode: "dark" },
  { id: "tidemark-light", name: "Tidemark light", style: "tidemark", mode: "light" },
  { id: "tidemark-dark", name: "Tidemark dark", style: "tidemark", mode: "dark" },
  { id: "drafting-light", name: "AquaTrak Drafting light", style: "drafting", mode: "light" },
  { id: "drafting-dark", name: "AquaTrak Drafting dark", style: "drafting", mode: "dark" },
];

export const SWATCHES: Record<StyleId, { light: string[]; dark: string[] }> = {
  drafting: {
    light: ["#eceae4", "#fffdf9", "#1f6b63", "#1b1d1c"],
    dark: ["#121615", "#202726", "#4fb3a6", "#e9ece8"],
  },
  aquatrak: {
    light: ["#eef1f5", "#ffffff", "#17876f", "#17212e"],
    dark: ["#111923", "#1a2532", "#3cbf9c", "#e5ecf4"],
  },
  lab: {
    light: ["#f3f0e9", "#fbfaf6", "#2e9387", "#1f1d1a"],
    dark: ["#141311", "#1c1b18", "#3fb3a5", "#f1ede5"],
  },
  tidemark: {
    light: ["#eef0f2", "#f8f9fa", "#4a4f57", "#131416"],
    dark: ["#141518", "#202226", "#8c929a", "#f2f3f5"],
  },
};

export const ACCENT_SWATCH: Record<Accent, string> = {
  periwinkle: "#b9c6ff",
  mint: "#9be8c8",
  lime: "#d4f54a",
  amber: "#ffc46b",
};

export const DEFAULT_APPEARANCE: Appearance = { style: "drafting", mode: "system", accent: "periwinkle" };

function isStyle(v: unknown): v is StyleId {
  return STYLES.some((s) => s.id === v);
}

function isMode(v: unknown): v is Mode {
  return v === "light" || v === "dark" || v === "system";
}

function isAccent(v: unknown): v is Accent {
  return ACCENTS.some((a) => a.id === v);
}

export function loadAppearance(): Appearance {
  try {
    const raw = localStorage.getItem("appearance");
    const d: unknown = raw == null ? null : JSON.parse(raw);
    const { style, mode, accent, v } = (d && typeof d === "object" ? d : {}) as Record<string, unknown>;
    return {
      style: v === 2 && isStyle(style) ? style : DEFAULT_APPEARANCE.style,
      mode: isMode(mode) ? mode : DEFAULT_APPEARANCE.mode,
      accent: isAccent(accent) ? accent : DEFAULT_APPEARANCE.accent,
    };
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

export function saveAppearance({ style, mode, accent }: Appearance): void {
  try {
    localStorage.setItem("appearance", JSON.stringify({ style, mode, accent, v: 2 }));
  } catch {
  }
}

export function resolvePalette(a: Appearance, prefersDark: boolean): string {
  const dark = a.mode === "dark" || (a.mode === "system" && prefersDark);
  return `${a.style}-${dark ? "dark" : "light"}`;
}

export function applyAppearance(
  a: Appearance,
  root: HTMLElement = document.documentElement,
  prefersDark: boolean = matchMedia("(prefers-color-scheme: dark)").matches,
): string {
  const id = resolvePalette(a, prefersDark);
  const scheme = id.endsWith("-dark") ? "dark" : "light";
  const accent = a.style === "tidemark" ? a.accent : undefined;
  root.dataset.style = a.style;
  root.dataset.palette = id;
  if (accent) root.dataset.accent = accent;
  else delete root.dataset.accent;
  root.style.colorScheme = scheme;
  try {
    localStorage.setItem("appearance-boot", JSON.stringify({ style: a.style, palette: id, scheme, accent }));
  } catch {
  }
  return id;
}
