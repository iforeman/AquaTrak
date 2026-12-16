# 33 — Manual 01: the AquaTrak user manual

Added 2026-11-23. The owner asked for a standalone user manual for AquaTrak, covering the Aquadex, AquaCalc Pro and
every other feature. It includes the feature infographics and is made the way `AUTOMATION-PROMPT.md` describes:
scripts do every deterministic step, and the model writes only small files, each checked by a script.

- **Output:** `master-spec/manual/AquaTrak-Manual.html`, one self-contained file that works offline and prints.
- **What the model writes:** 69 sections, `master-spec/manual/sections/<ID>.md`. That's one per inventory feature
  (FEAT-01 to FEAT-64), two extra for AquaCalc Pro (CALC-01, CALC-02), and three appendices (APP-01 glossary, APP-02
  troubleshooting, APP-03 your data).
- **What `manual.mjs build` adds with no tokens:**
  - the 16 chapters
  - each chapter's Quick start, taken word for word from the Help tutorial (`app/src/data/tutorial.json`)
  - the feature infographic under each FEAT section, drawn by `master-spec/info/tools/poster.mjs` from the
    26-info analysis cards
  - the App map appendix, from Help › App map
  - the contents list and cross-links
- **What `manual.mjs brief <IDs>` prints for each section:**
  - the feature's inventory row
  - its analysis card: triggers, steps and edge cases
  - its tutorial chapter and app-map entries
  - the labels found on its screens
- **What `manual.mjs check <IDs>` enforces:**
  - the section layout: Summary, Where, What it does, How to use it (2 or more numbered steps), Tips
  - the word limits
  - that every **bold** label and every Where step is real on-screen text in `app/src`, so no invented buttons
  - no HTML and no web links

Agent: claude sonnet
Claude tools: Read,Grep,Glob,Write,Edit,Bash(node master-spec/manual/tools/manual.mjs:*)
Claude effort: medium
First task: T231

## How to run it

```bash
./run-mod.sh manual
```

No review pause. The watchdog is `./claude-check.sh manual --watch`; logs are `logs/run-mod-33.log`,
`logs/claude-part-33.log` and `logs/claude-usage-33.log`.

## Decisions

- **Parts of 23 sections:** 69 sections in 3 parts, in reading order, so each part covers whole chapters.
- **Audience:** a beginner to intermediate fish keeper, not a programmer. Function names, file paths and code belong
  in the infographics, not in the text.
- **Facts come from the code:** the analysis cards date from 21 Nov 2026. Fix 01 and Fix 02 changed some screens
  since then, so a section checks a doubtful detail in the current code, and the bold-label check catches stale
  wording.

## Sources

- `master-spec/info/` (inventory, cards, enrich, poster.mjs), `app/src/data/tutorial.json`,
  `app/src/screens/HelpMap.tsx`, `app/src/vendor/aquacalc-pro/`, and the app source

## T231 — Manual sections
3 parts, 69 sections.

### T231 part 1 — 23 sections
**PROMPT**
```
Write manual sections FEAT-01, FEAT-02, FEAT-56, FEAT-58, FEAT-59, FEAT-03, FEAT-04, FEAT-05, FEAT-06, FEAT-07, FEAT-08, FEAT-09, FEAT-10, FEAT-11, FEAT-12, FEAT-37, FEAT-44, FEAT-22, FEAT-23, FEAT-24, FEAT-25, FEAT-26, FEAT-27 (23 sections).
1. Run: node master-spec/manual/tools/manual.mjs brief <IDs>  for a few sections at a time (e.g. one chapter). It prints each section's facts and the
   exact labels on its screens.
2. Write master-spec/manual/sections/<ID>.md for every ID above, in the format of the standing prompt. Check a doubtful
   detail in the current code (Read only the lines you need).
3. Run: node master-spec/manual/tools/manual.mjs check FEAT-01,FEAT-02,FEAT-56,FEAT-58,FEAT-59,FEAT-03,FEAT-04,FEAT-05,FEAT-06,FEAT-07,FEAT-08,FEAT-09,FEAT-10,FEAT-11,FEAT-12,FEAT-37,FEAT-44,FEAT-22,FEAT-23,FEAT-24,FEAT-25,FEAT-26,FEAT-27  and fix what it reports until it prints ok.
```
**TEST**
```bash
node master-spec/manual/tools/manual.mjs check FEAT-01,FEAT-02,FEAT-56,FEAT-58,FEAT-59,FEAT-03,FEAT-04,FEAT-05,FEAT-06,FEAT-07,FEAT-08,FEAT-09,FEAT-10,FEAT-11,FEAT-12,FEAT-37,FEAT-44,FEAT-22,FEAT-23,FEAT-24,FEAT-25,FEAT-26,FEAT-27 && node master-spec/manual/tools/manual.mjs build
```

### T231 part 2 — 23 sections
**PROMPT**
```
Write manual sections FEAT-36, FEAT-13, FEAT-14, FEAT-15, FEAT-16, FEAT-17, FEAT-18, FEAT-19, FEAT-20, FEAT-21, FEAT-41, FEAT-42, FEAT-43, FEAT-63, FEAT-38, FEAT-39, FEAT-40, FEAT-28, FEAT-29, FEAT-30, FEAT-31, FEAT-32, FEAT-33 (23 sections).
1. Run: node master-spec/manual/tools/manual.mjs brief <IDs>  for a few sections at a time (e.g. one chapter). It prints each section's facts and the
   exact labels on its screens.
2. Write master-spec/manual/sections/<ID>.md for every ID above, in the format of the standing prompt. Check a doubtful
   detail in the current code (Read only the lines you need).
3. Run: node master-spec/manual/tools/manual.mjs check FEAT-36,FEAT-13,FEAT-14,FEAT-15,FEAT-16,FEAT-17,FEAT-18,FEAT-19,FEAT-20,FEAT-21,FEAT-41,FEAT-42,FEAT-43,FEAT-63,FEAT-38,FEAT-39,FEAT-40,FEAT-28,FEAT-29,FEAT-30,FEAT-31,FEAT-32,FEAT-33  and fix what it reports until it prints ok.
```
**TEST**
```bash
node master-spec/manual/tools/manual.mjs check FEAT-36,FEAT-13,FEAT-14,FEAT-15,FEAT-16,FEAT-17,FEAT-18,FEAT-19,FEAT-20,FEAT-21,FEAT-41,FEAT-42,FEAT-43,FEAT-63,FEAT-38,FEAT-39,FEAT-40,FEAT-28,FEAT-29,FEAT-30,FEAT-31,FEAT-32,FEAT-33 && node master-spec/manual/tools/manual.mjs build
```

### T231 part 3 — 23 sections
**PROMPT**
```
Write manual sections FEAT-34, FEAT-35, FEAT-49, FEAT-48, FEAT-50, FEAT-52, FEAT-64, CALC-01, CALC-02, FEAT-51, FEAT-45, FEAT-46, FEAT-47, FEAT-53, FEAT-54, FEAT-55, FEAT-57, FEAT-60, FEAT-61, FEAT-62, APP-03, APP-02, APP-01 (23 sections).
1. Run: node master-spec/manual/tools/manual.mjs brief <IDs>  for a few sections at a time (e.g. one chapter). It prints each section's facts and the
   exact labels on its screens.
2. Write master-spec/manual/sections/<ID>.md for every ID above, in the format of the standing prompt. Check a doubtful
   detail in the current code (Read only the lines you need).
3. Run: node master-spec/manual/tools/manual.mjs check FEAT-34,FEAT-35,FEAT-49,FEAT-48,FEAT-50,FEAT-52,FEAT-64,CALC-01,CALC-02,FEAT-51,FEAT-45,FEAT-46,FEAT-47,FEAT-53,FEAT-54,FEAT-55,FEAT-57,FEAT-60,FEAT-61,FEAT-62,APP-03,APP-02,APP-01  and fix what it reports until it prints ok.
4. Last part: run  node master-spec/manual/tools/manual.mjs check all  and fix any section it lists, then run  node master-spec/manual/tools/manual.mjs build.
```
**TEST**
```bash
node master-spec/manual/tools/manual.mjs check all && node master-spec/manual/tools/manual.mjs build
```

## Progress tracker
- Manual 01:
- [x] T231 Manual sections
