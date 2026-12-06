# Vendored from aquacalc-pro

Copied from `/Volumes/Ians_Data-Fast_Disk/Users/Ian_Ext/aquacalc-pro/src` on 2026-11-03.

One local edit: `lucide-react` 1.x has no `Trello` icon, so two icons were swapped:

- `shapes.tsx`: the `Octagon` shape's icon is `Octagon` (was `Trello`), and the `Trello` import was changed to `Octagon`.
- `AquaCalcPro.tsx`: the "Stocking Level Notes" icon is `StickyNote` (was `Trello`), and the `Trello` import was changed to `StickyNote`.

20-issues-01 (T156): the header's units chip (a gear icon and "cm / L") was removed from `AquaCalcPro.tsx`; units are set in AquaTrak's Settings.

To update: copy again and redo the Trello edit and the units chip removal.
