# AquaCalc Pro

Standalone tank calculator extracted from AquaTrak: 12 tank shapes with their diagrams and icons, displacement, weight, glass, heater, flow and filter-media estimates, all tooltips, and the Engineering Reference Guide.

The look is Neumorphism and Claymorphism, using the design system from AquaTrak (`app_aquatic_clone`): its 11 palettes, its two shadow recipes and its rules (selected items press in, and the main action is the only filled element). Everything is driven by `--neu-*` tokens, so style and palette changes apply instantly.

It ships as TypeScript source, like shadcn components, so the host's Vite build compiles it.

## Add it to a project

Requires React 18 or 19 and Tailwind 3.4 or 4.

```bash
pnpm add file:../aquacalc-pro @radix-ui/react-dialog @radix-ui/react-popover @radix-ui/react-select @radix-ui/react-tooltip clsx tailwind-merge lucide-react
```

Import the styles once, in your entry file:

```ts
import "aquacalc-pro/palettes.css"; // skip this line if your app already defines --neu-* (AquaTrak does)
import "aquacalc-pro/styles.css";
```

Then make Tailwind scan the package.

Tailwind 4, in your main CSS file (path relative to that file):

```css
@source "../node_modules/aquacalc-pro/src";
```

Tailwind 3, in `tailwind.config.js`:

```js
content: ["./src/**/*.{ts,tsx}", "./node_modules/aquacalc-pro/src/**/*.{ts,tsx}"],
```

Enter and exit fades use `tw-animate-css` (Tailwind 4) or `tailwindcss-animate` (Tailwind 3). Without them the UI still works, just without the fades.

If you change this package, run `pnpm install --force` in the host and start Vite once with `--force`. Vite caches the installed copy.

## Use it

```tsx
import { AquaCalcProDialog } from "aquacalc-pro";

<AquaCalcProDialog
  open={open}
  onClose={() => setOpen(false)}
  lenUnit={settings.lenUnit}   // "cm" | "inch"
  volUnit={settings.volUnit}   // "L" | "US Gal"
  initialData={{ shape: "Rectangle", dims: { length: "120" }, notes: tank.notes }}
  onApply={({ shape, dims, results, notes }) => saveTank.mutate({ shape, dims, notes, volumeL: results.netWaterL })}
/>
```

- `AquaCalcPro` is the same calculator as an inline panel. Give its container a height. It takes the same props except `open`.
- Leave out `onApply` for a plain calculator with Close and Done buttons.
- `aquacalc-pro/engine` has the calculation with no React: `calculateAll`, `calculateVolume`, `parseDims`, `buildSpecNotes`.
- `ShapeDiagram`, `TANK_SHAPE_OPTIONS` and `INPUT_FIELDS` are exported for use elsewhere.

### Tauri, SQLite, React Query, Zustand

The calculator needs none of these. In AquaTrak it was already pure front end with no Rust or SQL. Keep units in your Zustand settings store and pass them as props, then persist the `onApply` payload through your usual React Query mutation and Tauri command. Form state stays local to the component.

## Theme

Set these on `<html>`, as AquaTrak does:

```ts
root.dataset.style = "clay";            // "neu" | "clay"
root.dataset.palette = "clay-aquascape";
root.style.colorScheme = "light";       // match the palette
```

| Style | Light | Dark |
|---|---|---|
| `neu` | `classic`, `clear`, `lagoon` | `marine`, `trench`, `kelp` |
| `clay` | `clay-aquascape`, `clay-pastel`, `clay-estuary` | `clay-reef`, `clay-night` |

`src/palettes.css` is a verbatim copy of that app's tokens. With no attributes set, you get Classic in Neumorphism.

For a different palette, define the same tokens yourself: `--neu-surface`, `--neu-card` (optional), `--neu-shadow`, `--neu-highlight`, `--neu-accent`, `--neu-accent-ink`, `--neu-text`, `--neu-text-muted`, `--neu-warn`, `--neu-bad`, `--neu-on-accent`, plus the shadow, radius and speed tokens in `palettes.css`.

Component classes are prefixed `ac-` so they can't collide with a host's `neu-*` utilities. `styles.css` is deliberately unlayered, so it beats Tailwind utilities on the same property. Tailwind 4 or 3 utilities can't override `ac-*` styling.

Shadows use `color-mix()`: Safari/WKWebView 16.2+ (macOS 13.1+), Chrome/WebView2 111+, Firefox 113+.

## Changes from AquaTrak

Numbers match for the shapes and units not listed here.

| Issue in AquaTrak | Effect | Now |
|---|---|---|
| Flat Back Cylinder used a hidden `length` (default 100) | 30 × 50 cm tank showed 370 L, not 71 L | New visible Straight Section field, default 0 (`straight_depth`) |
| Cube substrate used the unrelated `height` value | Wrong substrate and useful volume | Uses the side length |
| Cube showed a Height field that did nothing | Misleading input | Removed; Substrate is now field B |
| Displacements in US Gal were subtracted as litres | Net water wrong in imperial | Converted by `parseDims` |
| Filter media always showed kg | Wrong unit in imperial | Shows lbs |
| L-Shaped counted the corner twice | Volume read high when measured as drawn | Corner counts once; fields renamed to match the diagram; `width2` default is now 100 |
| Flat Back Hexagon ignored Side (C) | Volume read low against the drawn shape | Corners are cut using Side (C) |
| Weight alerts always said kg | Wrong unit in imperial | Follow the display units, like the weight tiles |
| Negative displacements added water | Net volume could inflate | Clamped to 0 |
| Info tooltips on results were not keyboard reachable | Accessibility | Real focusable buttons with labels |
| `onConfirm(result, dims, subH)` had a `floorL` holding a depth | Confusing API | Single `onApply(payload)` |

Field labels and buttons are now sentence case rather than capitals, and sans-serif tabular numbers replace the monospace font, to match AquaTrak.

The older `--- Suggested…` note delimiters AquaTrak migrated from are not recognised by `buildSpecNotes`.

**Importing saved AquaTrak tanks:** L-Shaped `width2` used to be the leg's own width and is now the overall width (D), so saved L-Shaped dimensions need `width2 = width + old width2`. Other saved L-Shaped and Flat Back Hexagon dimensions keep their meaning, but their volumes change.

Impossible geometry now counts as invalid and shows "Enter valid dims": for L-Shaped, C above A or B above D; for Flat Back Hexagon, B above A, or a Side (C) too short to reach the front pane or too deep for the tank.

## Develop

```bash
pnpm install --ignore-workspace
```

```bash
pnpm check
```

`demo/` is a small Tailwind 4 host app installing this package, with all 11 palettes, a dialog and imperial units. Run `pnpm install && pnpm dev` inside it.
