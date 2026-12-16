# Reusable prompt: update Help & Tutorial, the App map and the AquaTrak user manual

Use this whenever the app has changed and Help needs to catch up: Help › Tutorial (chapters with video clips),
Help › App map and the user manual. It works out for itself what changed since the last update, and it keeps every
infographic in the style set in `INFOGRAPHIC-STYLE.md`.

Paste everything inside the box into a new Claude Code session in this repo (Opus for setup and review). First
change the lines marked `<<…>>`.

```text
Run a Help and manual update, plan <<NN-help-MM, the next free NN in reverse-engineering/ and the next MM>>,
automatically and end to end. Follow reverse-engineering/AUTOMATION-PROMPT.md for the run, progress display,
watchdog, usage pauses, final check and sync. These steps add the Help-specific parts.

Goal: bring Help › Tutorial, Help › App map and the user manual up to date with the app as it is now, and make every
infographic follow reverse-engineering/INFOGRAPHIC-STYLE.md.
Batch review: pause after the research part so I can review the change report before anything is rewritten.
Extra notes: <<anything specific for this round, or "none">>

What exists (reuse it; don't rebuild it):
- Tutorial: app/src/data/tutorial.json (chapters with summary, steps and `record` steps), app/src/lib/tutorial.ts,
  app/src/screens/Tutorial.tsx, and the clips in app/public/tutorial/<chapter>.mp4, filmed with
  `node app/scripts/record-tutorial.mjs [chapter]` (headless Chrome + ffmpeg, sample aquariums, 1024 × 640, no
  sound). Tests: app/src/screens/help.test.tsx.
- App map: app/src/screens/HelpMap.tsx.
- Manual: master-spec/manual/tools/manual.mjs (brief, check, build), master-spec/manual/sections/<ID>.md
  (FEAT-nn, CALC-nn, APP-nn), and the output master-spec/manual/AquaTrak-Manual.html. Facts come from
  master-spec/info/ (inventory.json, cards/, enrich/). Its rules (layout, word limits, real on-screen labels,
  audience) are in reverse-engineering/33-manual-01.md.
- Infographics:
  - guide images: app/public/guides/*.webp, listed in GUIDES in app/src/components/guides/GuideButton.tsx;
  - the manual's feature infographics: master-spec/info/tools/poster.mjs (POSTER_CSS);
  - FishBase Rebuild: app/scripts/fishbase-rebuild/docs/infographic.html and its copy in
    app/tools/FishBase Rebuild.app/Contents/Resources/docs/.
- Earlier rounds: 24-issues-05 (T180, the tutorial and app map) and 33-manual-01 (T231, Manual 01), plus any later
  NN-help-MM plans. Read only their headers and Decisions.

Setup (you, before the run; commit it as "<plan> setup"):
1. Find the baselines with no tokens:
     git log -1 --format=%h -- app/src/data/tutorial.json app/src/screens/HelpMap.tsx
     git log -1 --format=%h -- master-spec/manual/sections
   Every change after those commits is in scope.
2. The zero-token tools exist (added by 39-help-01); check they still run, and extend them if this round needs it:
     node master-spec/manual/tools/manual.mjs gaps [--help|--strict]   what Help and the manual no longer cover
     node master-spec/manual/tools/manual.mjs infocheck [poster|fishbase|html|guides|all]   infographic style
     node master-spec/manual/tools/manual.mjs batch N|count            sections to write, from todo.json
     node master-spec/manual/tools/manual.mjs plan <plan.md> <task>    one "write sections" part per batch
   New chapters and sections go in master-spec/manual/extra.json; the sections to write in todo.json; routes that
   need no Help in gaps-ignore.json. Copy 39-help-01's check script, research part (T265) and plan shape.
3. Make the git tree clean for run-mod.sh: mark the owner's uncommitted files skip-worktree and add untracked
   folders to .git/info/exclude for the run, and undo both in the final step.
4. Write the plan in the repo format (copy the newest NN-*.md and its .prompt.txt):
     Agent: claude sonnet
     Claude tools: Read,Grep,Glob,Write,Edit,Bash(node master-spec/manual/tools/manual.mjs:*),
       Bash(node app/scripts/record-tutorial.mjs:*)
     Claude effort: medium
   Use parts of about 20-25 items, and dry-run every TEST with placeholder files, then restore the tree.

Parts:
A. Research: write reverse-engineering/<plan>-changes.md from `manual.mjs gaps` and the current code. Use one row
   per change, giving:
   - what changed, and where it is on screen;
   - the tutorial chapter it affects (new, update or none), and whether the clip needs re-recording;
   - the App map entry;
   - the manual section (new FEAT-nn or update);
   - the infographic (new guide, updated guide, or poster);
   - any stale wording.
   Use facts from the current code only. PAUSE for my review.
B. Infographic style (deterministic; no model writing):
   - restyle POSTER_CSS in poster.mjs and the FishBase infographic.html to the palette, type and card rules (CSS
     only: no new text, same structure);
   - keep both FishBase copies identical;
   - rebuild the manual.
   For guide images that fail infocheck, and for any new guide the report asks for, write a Nano Banana prompt per
   image in infographic/PROMPTS.md (the folder is local and untracked):
   - start with the base prompt from INFOGRAPHIC-STYLE.md § 7;
   - write every line of text out word for word;
   - use the 2 × 2 numbered-card layout unless the style file allows a variant.
   List them in the final report; I'll generate the images, and you convert them later with § 6.
C. Tutorial and App map:
   - update tutorial.json (new chapters for new areas, changed steps, `record` steps that match the current
     labels), HelpMap.tsx and help.test.tsx;
   - mention the matching guide in a chapter where one exists ("Open the Filter guide on the Equipment screen");
   - re-record only the chapters that changed, and check each clip plays and is about 1024 × 640.
D. New features get sections in master-spec/manual/extra.json (written by the research part, with the files a
   writer needs in `read`), not inventory cards: `manual.mjs brief` prints their facts and screen labels.
E. Manual sections: in reading order, in parts of about 20-25:
   - rewrite every section the report marks as stale;
   - write the new ones;
   - use the same layout, word limits and audience as Manual 01 (a beginner to intermediate fish keeper; no code
     or file paths in the text).
   Each part's TEST is `manual.mjs check <IDs>` printing ok.
F. Build:
   - first copy the current manual to master-spec/manual/AquaTrak-Manual-<previous MM>.html;
   - then make `manual.mjs build` add chapters for new areas and show each guide image in its chapter (§ 6
     sizes, alt text from GUIDES);
   - take Quick start from tutorial.json and the App map appendix from HelpMap.tsx;
   - stamp the app version (src-tauri/tauri.conf.json) and the date on the title page.
   The output stays one self-contained, offline, printable HTML file.
G. Final check:
     cd app && npx tsc --noEmit && npx vitest run
     node master-spec/manual/tools/manual.mjs check (all sections)
     node master-spec/manual/tools/manual.mjs gaps   → nothing missing
     node master-spec/manual/tools/manual.mjs infocheck → ok, apart from the guide images waiting for me
     graphify update .
   Then commit and sync.

House rules:
- Never edit an existing migration. This work should need none; if it does, quit `tauri dev` first.
- Use askConfirm / showMessage, never window.confirm or alert.
- Screens use neu-* tokens only (the noRawColours and themeMatrix tests). The infographic palette is for
  infographics, not screens.
- Shop text and images stay local (*.local is gitignored), and no wording copied from shop sites.
- Sync with ./sync-github.sh. It refuses with uncommitted changes, so stash any uncommitted files that aren't part
  of this run (for example research/cu-aquatics/REPORT.md and the untracked infographic/ folder), sync, then pop.
- Commits end with "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>".
- UK English; litres, cm and °C.

At the end, tell me:
- what changed in the tutorial, the App map and the manual;
- the clips re-recorded;
- the infocheck result;
- the Nano Banana prompts waiting for me;
- where to open the manual;
- the usage, and the GitHub commit.
```

## Model choice

Run setup, research and review with Claude (Opus). Setup and research read across many commits and screens, and
they write the zero-token tools. A local model tends to lose file contents on long runs like that. The section
parts run headless on Claude Sonnet at medium effort, as Manual 01 did. They are the only parts small and
script-checked enough to try on the local model if you want to save plan usage. Recording the clips and building
the manual use no tokens either way.
