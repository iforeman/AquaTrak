export const STYLE = "aquatrak";
export type Mode = "light" | "dark" | "system";
export type Appearance = { mode: Mode };

export type Palette = { id: string; name: string; mode: "light" | "dark" };

export const PALETTES: Palette[] = [
  { id: "aquatrak-light", name: "AquaTrak light", mode: "light" },
  { id: "aquatrak-dark", name: "AquaTrak dark", mode: "dark" },
];

export const DEFAULT_APPEARANCE: Appearance = { mode: "system" };

function isMode(v: unknown): v is Mode {
  return v === "light" || v === "dark" || v === "system";
}

export function loadAppearance(): Appearance {
  try {
    const raw = localStorage.getItem("appearance");
    const d: unknown = raw == null ? null : JSON.parse(raw);
    const mode = d && typeof d === "object" ? (d as Record<string, unknown>).mode : undefined;
    return { mode: isMode(mode) ? mode : DEFAULT_APPEARANCE.mode };
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

export function saveAppearance(a: Appearance): void {
  try {
    localStorage.setItem("appearance", JSON.stringify({ mode: a.mode }));
  } catch {
  }
}

export function resolvePalette(a: Appearance, prefersDark: boolean): string {
  const dark = a.mode === "dark" || (a.mode === "system" && prefersDark);
  return dark ? "aquatrak-dark" : "aquatrak-light";
}

export function applyAppearance(
  a: Appearance,
  root: HTMLElement = document.documentElement,
  prefersDark: boolean = matchMedia("(prefers-color-scheme: dark)").matches,
): string {
  const id = resolvePalette(a, prefersDark);
  const scheme = id === "aquatrak-dark" ? "dark" : "light";
  root.dataset.style = STYLE;
  root.dataset.palette = id;
  root.style.colorScheme = scheme;
  try {
    localStorage.setItem("appearance-boot", JSON.stringify({ style: STYLE, palette: id, scheme }));
  } catch {
  }
  return id;
}
