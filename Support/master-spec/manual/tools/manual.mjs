#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { poster, POSTER_CSS, SPRITE } from '../../info/tools/poster.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../..');
const MAN = path.join(ROOT, 'master-spec/manual');
const INFO = path.join(ROOT, 'master-spec/info');
const SEC = path.join(MAN, 'sections');
const die = (m) => { console.error(m); process.exit(1); };
const rd = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const json = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const jsonOr = (f) => (fs.existsSync(f) ? json(f) : null);
const h = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const CHAPTERS = [
  ['start', 'Getting started', ['FEAT-01', 'FEAT-02', 'FEAT-56', 'FEAT-58', 'FEAT-59']],
  ['aquariums', 'Your aquariums', ['FEAT-03', 'FEAT-04', 'FEAT-05', 'FEAT-06', 'FEAT-07', 'FEAT-08', 'FEAT-09', 'FEAT-10', 'FEAT-11', 'FEAT-12', 'FEAT-37', 'FEAT-44']],
  ['stock', 'Fish and invertebrates', ['FEAT-22', 'FEAT-23', 'FEAT-24', 'FEAT-25', 'FEAT-26']],
  ['plants', 'Plants and aquascaping', ['FEAT-27', 'FEAT-36']],
  ['water', 'Water testing', ['FEAT-13', 'FEAT-14', 'FEAT-15', 'FEAT-16', 'FEAT-17', 'FEAT-18', 'FEAT-19', 'FEAT-20', 'FEAT-21']],
  ['care', 'Care tasks and reminders', ['FEAT-41', 'FEAT-42']],
  ['logbook', 'The logbook', ['FEAT-43', 'FEAT-63']],
  ['equipment', 'Equipment, storeroom and pantry', ['FEAT-38', 'FEAT-39', 'FEAT-40']],
  ['aquadex', 'The Aquadex', ['FEAT-28', 'FEAT-29', 'FEAT-30', 'FEAT-31', 'FEAT-32', 'FEAT-33', 'FEAT-34', 'FEAT-35']],
  ['planning', 'Planning tools', ['FEAT-49', 'FEAT-48', 'FEAT-50', 'FEAT-52']],
  ['aquacalc', 'AquaCalc Pro', ['FEAT-64', 'CALC-01', 'CALC-02']],
  ['fertiliser', 'Fertiliser', ['FEAT-51']],
  ['problems', 'Problems and emergencies', ['FEAT-45', 'FEAT-46', 'FEAT-47']],
  ['money', 'Money', ['FEAT-53', 'FEAT-54']],
  ['settings', 'Settings, backups and privacy', ['FEAT-55', 'FEAT-57', 'FEAT-60', 'FEAT-61', 'FEAT-62']],
  ['appendix', 'Reference', ['APP-03', 'APP-02', 'APP-01']],
];
const EXTRA = {
  'CALC-01': { name: 'AquaCalc Pro: shapes and measuring', purpose: 'Choosing a tank shape, entering its measurements and units, and what each input means.',
    read: ['app/src/vendor/aquacalc-pro/README.md', 'app/src/vendor/aquacalc-pro/shapes.tsx', 'app/src/vendor/aquacalc-pro/AquaCalcPro.tsx'] },
  'CALC-02': { name: 'AquaCalc Pro: results and applying them', purpose: 'Reading the results (volumes, weight, glass thickness, heater, flow, spec notes) and Apply Config to an aquarium.',
    read: ['app/src/vendor/aquacalc-pro/engine.ts', 'app/src/vendor/aquacalc-pro/AquaCalcPro.tsx', 'app/src/components/AddTankDialog.tsx'] },
  'APP-01': { name: 'Glossary', purpose: 'Plain-language meanings of the fish-keeping and app terms used in this manual (bioload, nitrogen cycle, free ammonia, GH, KH, TDS, ad-hoc test, juvenile, storeroom and so on).',
    read: ['app/src/lib/waterRanges.ts', 'app/src/lib/ammonia.ts'] },
  'APP-02': { name: 'Troubleshooting and FAQ', purpose: 'Answers to common questions and what to do when something looks wrong (no photos, a value shows Low or High, a backup fails, the AI features are off).',
    read: ['app/src/lib/confirm.ts', 'app/src/components/ErrorBoundary.tsx'] },
  'APP-03': { name: 'Your data: where it lives and how to keep it safe', purpose: 'What is stored on this computer (database, photos, settings), why nothing leaves it, and a backup routine.',
    read: ['app/src/lib/backup.ts'] },
};
const XTRA = jsonOr(path.join(MAN, 'extra.json')) || {};
for (const c of XTRA.chapters || []) {
  if (CHAPTERS.some(([id]) => id === c.id)) continue;
  const at = CHAPTERS.findIndex(([id]) => id === c.after);
  CHAPTERS.splice(at < 0 ? CHAPTERS.length - 1 : at + 1, 0, [c.id, c.name, []]);
}
for (const [id, s] of Object.entries(XTRA.sections || {})) {
  EXTRA[id] = s;
  const ch = CHAPTERS.find(([c]) => c === s.chapter) || die(`extra.json: ${id} names unknown chapter ${s.chapter}`);
  if (!ch[2].includes(id)) ch[2].push(id);
}
const isFeature = (id) => id.startsWith('FEAT') || EXTRA[id]?.kind === 'feature';
const ORDER = CHAPTERS.flatMap(([c, , ids]) => ids.map((id) => [id, c]));
const chapterOf = Object.fromEntries(ORDER);
const inventory = () => json(path.join(INFO, 'inventory.json'));
const tutorial = () => json(path.join(ROOT, 'app/src/data/tutorial.json')).chapters;

function appMap() {
  const src = rd('app/src/screens/HelpMap.tsx'); const out = []; let area = '';
  for (const l of src.split('\n')) {
    const a = l.match(/\{ id: "(\w+)", title: "([^"]+)", why: "([^"]+)"/); if (a) { area = a[2]; out.push({ area, why: a[3], head: true }); }
    const m = l.match(/\{ label: "([^"]+)", to: "([^"]+)", what: "([^"]+)" \}/); if (m && area) out.push({ area, label: m[1], to: m[2], what: m[3] });
  }
  return out;
}

let CORPUS = null;
function corpus() {
  if (CORPUS) return CORPUS;
  const walk = (d, out = []) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, out); else if (/\.(tsx?|json)$/.test(e.name) && !/\.(test|spec)\./.test(e.name)) out.push(p); } return out; };
  CORPUS = walk(path.join(ROOT, 'app/src')).map((f) => fs.readFileSync(f, 'utf8')).join('\n').toLowerCase()
    .replace(/&apos;|&#39;|\\'/g, "'").replace(/&amp;/g, '&').replace(/[’‘]/g, "'").replace(/\s+/g, ' ');
  return CORPUS;
}
const norm = (s) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').replace(/[.:…]+$/, '').trim();
const found = (label) => corpus().includes(norm(label));

function labelsIn(file) {
  if (!fs.existsSync(path.join(ROOT, file))) return [];
  const src = rd(file); const out = new Set();
  for (const m of src.matchAll(/>\s*([A-Z][^<>{}\n]{1,48}?)\s*</g)) out.add(m[1].trim());
  for (const m of src.matchAll(/(?:label|title|placeholder|aria-label|heading)=?:?\s*["'`]([A-Z][^"'`{}\n]{1,48})["'`]/g)) out.add(m[1].trim());
  return [...out].filter((s) => /[a-z]/.test(s) && !/[=;()]/.test(s));
}

function ids(arg) {
  if (!arg) die('give an ID list, e.g. FEAT-01,FEAT-02');
  if (arg === 'all') return ORDER.map(([id]) => id);
  const list = arg.split(/[\s,]+/).filter(Boolean);
  for (const id of list) if (!chapterOf[id]) die(`unknown section ${id}`);
  return list;
}

function brief(arg) {
  const inv = inventory(); const byId = new Map(inv.map((x) => [x.id, x])); const tut = tutorial(); const map = appMap();
  const feats = json(path.join(INFO, 'features.json'));
  for (const id of ids(arg)) {
    const ch = chapterOf[id]; const t = tut.find((c) => c.id === ch);
    console.log(`\n########## ${id} → sections/${id}.md   (chapter: ${CHAPTERS.find((c) => c[0] === ch)[1]})`);
    if (EXTRA[id]) {
      console.log(`name: ${EXTRA[id].name}\npurpose: ${EXTRA[id].purpose}\nread what you need of: ${EXTRA[id].read.join(', ')}`);
      if (id.startsWith('CALC') || isFeature(id)) console.log(`screen labels (use these exact words in **bold**):\n  ${EXTRA[id].read.flatMap(labelsIn).slice(0, 80).join(' | ')}`);
      continue;
    }
    const x = byId.get(id); const f = feats.find((y) => y.name === x.name) || {};
    console.log(`name: ${x.name}\npurpose: ${x.purpose}\nin the app's Help: ${x.help}\nentry: ${x.file}:${x.line}-${x.endLine}`);
    const files = [...new Set([x.file, ...(f.uses || []).map((u) => u.split('#')[0])])];
    console.log(`files it uses: ${files.join(', ')}`);
    const card = jsonOr(path.join(INFO, 'cards', `${id}.json`));
    if (card) {
      console.log(`analysis card (from the code, Nov 2026; check a detail in the code if unsure):`);
      for (const k of ['triggers', 'inputs', 'outputs', 'sideEffects']) if (card[k]?.length) console.log(`  ${k}: ${card[k].join(' · ')}`);
      (card.steps || []).forEach((s, i) => console.log(`  step ${i + 1} ${s.label}: ${s.detail}`));
      (card.edgeCases || []).forEach((e) => console.log(`  edge: ${e.case} → ${e.behaviour}`));
    }
    if (t) console.log(`tutorial chapter "${t.title}": ${t.summary}\n  ${t.steps.join('\n  ')}`);
    const hits = map.filter((m) => !m.head && (x.name.toLowerCase().includes(m.label.toLowerCase()) || m.label.toLowerCase().includes(x.name.split(' ')[0].toLowerCase())));
    if (hits.length) console.log(`app map: ${hits.map((m) => `${m.area} › ${m.label} (${m.what})`).join('; ')}`);
    console.log(`screen labels (use these exact words in **bold**):\n  ${files.flatMap(labelsIn).filter((v, i, a) => a.indexOf(v) === i).slice(0, 90).join(' | ')}`);
  }
  console.log(`\nWrite each section, then run: node master-spec/manual/tools/manual.mjs check ${arg}`);
}

const REQ = ['## What it does', '## How to use it', '## Tips'];
function checkOne(id) {
  const f = path.join(SEC, `${id}.md`); const P = [];
  if (!fs.existsSync(f)) return [`missing master-spec/manual/sections/${id}.md`];
  const t = fs.readFileSync(f, 'utf8'); const L = t.split('\n');
  if (!/^# \S/.test(L[0])) P.push('line 1 must be "# <Title>"');
  if (!/^Summary: .{20,220}$/m.test(t)) P.push('needs a "Summary: <one sentence, 20-220 chars>" line');
  const words = t.replace(/[#*`>|-]/g, ' ').split(/\s+/).filter(Boolean).length;
  const extra = !!EXTRA[id] && !id.startsWith('CALC') && !isFeature(id);
  const [lo, hi] = extra ? [180, 1100] : [120, 700];
  if (words < lo || words > hi) P.push(`${words} words; keep it between ${lo} and ${hi}`);
  if (!extra) {
    if (!/^Where: \S.{2,120}$/m.test(t)) P.push('needs a "Where: <Menu › Screen › Button>" line naming how to reach it');
    let at = -1;
    for (const r of REQ) { const i = L.findIndex((l) => l.trim() === r); if (i < 0) P.push(`missing heading "${r}"`); else if (i < at) P.push(`"${r}" is out of order`); else at = i; }
    const s = L.findIndex((l) => l.trim() === '## How to use it'); const e = L.findIndex((l, i) => i > s && /^## /.test(l));
    if (s >= 0 && L.slice(s, e < 0 ? undefined : e).filter((l) => /^\d+\. \S/.test(l)).length < 2) P.push('"How to use it" needs at least 2 numbered steps ("1. ...")');
    const where = (t.match(/^Where: (.*)$/m) || [, ''])[1];
    for (const seg of where.split('›').map((s) => s.replace(/\*\*/g, '').trim()).filter(Boolean)) if (!found(seg)) P.push(`Where: "${seg}" is not a label in the app`);
  } else if ((t.match(/^## \S/gm) || []).length < 2) P.push('needs at least two "## " headings');
  for (const m of t.matchAll(/\*\*([^*\n]{1,60})\*\*/g)) if (!found(m[1])) P.push(`**${m[1]}** is not an on-screen label in app/src (use bold only for exact labels; reword or drop the bold)`);
  const rel = (t.match(/^Related: (.*)$/m) || [, ''])[1];
  for (const r of rel.split(/[\s,]+/).filter(Boolean)) if (!chapterOf[r]) P.push(`Related: ${r} is not a section ID`);
  if (/<[a-z]/i.test(t.replace(/`[^`]*`/g, ''))) P.push('no HTML: plain Markdown only');
  if (/\]\(http/.test(t)) P.push('no web links: the manual must work offline');
  return P;
}
function check(arg) {
  let bad = 0;
  for (const id of ids(arg)) { const P = checkOne(id); if (P.length) { bad++; console.log(`${id}:\n  - ${P.join('\n  - ')}`); } }
  if (bad) { console.log(`\n${bad} section(s) to fix`); process.exit(1); }
  console.log('ok');
}

function inline(s) {
  return h(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b class="ui">$1</b>').replace(/\*([^*]+)\*/g, '<i>$1</i>')
    .replace(/\b([A-Z]{3,4}-\d\d)\b/g, (m) => (chapterOf[m] ? `<a href="#${m}">${title(m)}</a>` : m));
}
let TITLES = {};
const title = (id) => TITLES[id] || id;
function md(text, id) {
  const out = []; let list = null; let para = [];
  const flush = () => { if (para.length) out.push(`<p>${inline(para.join(' '))}</p>`); para = []; if (list) { out.push(`</${list}>`); list = null; } };
  for (const raw of text.split('\n')) {
    const l = raw.trimEnd();
    if (/^# /.test(l)) continue;   // the title is drawn by the section header
    if (/^(Summary|Where|Related): /.test(l)) continue;
    let m;
    if (!l.trim()) { flush(); continue; }
    if ((m = l.match(/^(#{2,3}) (.*)/))) { flush(); out.push(`<h${m[1].length + 1}>${inline(m[2])}</h${m[1].length + 1}>`); continue; }
    if ((m = l.match(/^> ?(.*)/))) { flush(); out.push(`<aside class="tip">${inline(m[1])}</aside>`); continue; }
    if ((m = l.match(/^(\d+)\. (.*)/)) || (m = l.match(/^[-*] (.*)/))) {
      const tag = /^\d/.test(l) ? 'ol' : 'ul'; if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; }
      if (list !== tag) { if (list) out.push(`</${list}>`); out.push(`<${tag}>`); list = tag; }
      out.push(`<li>${inline(m[m.length - 1])}</li>`); continue;
    }
    if (list && /^\s+\S/.test(raw)) { out[out.length - 1] = out.at(-1).replace(/<\/li>$/, ` ${inline(l.trim())}</li>`); continue; }
    if (list) { out.push(`</${list}>`); list = null; }
    para.push(l.trim());
  }
  flush();
  return out.join('\n');
}

function build() {
  const inv = inventory(); const byId = new Map(inv.map((x) => [x.id, x])); const tut = tutorial(); const map = appMap();
  const sec = {}; let missing = 0;
  for (const [id] of ORDER) {
    const f = path.join(SEC, `${id}.md`);
    if (fs.existsSync(f)) { const t = fs.readFileSync(f, 'utf8'); sec[id] = t; TITLES[id] = (t.match(/^# (.*)/) || [, id])[1]; }
    else { missing++; TITLES[id] = EXTRA[id]?.name || byId.get(id)?.name || id; }
  }
  const href = (i) => (chapterOf[i] ? `#${i}` : '#');
  const toc = CHAPTERS.map(([c, name, list], n) => `<li><a href="#ch-${c}">${n + 1}. ${h(name)}</a><ol>${list.map((id) => `<li><a href="#${id}">${h(title(id))}</a></li>`).join('')}</ol></li>`).join('');
  const chapters = CHAPTERS.map(([c, name, list], n) => {
    const t = tut.find((x) => x.id === c);
    const quick = t ? `<div class="quick"><h3>Quick start${t.clip || t.video ? '' : ''}</h3><p>${h(t.summary)}</p><ol>${t.steps.map((s) => `<li>${h(s)}</li>`).join('')}</ol><p class="dim">The same steps, with a short video, are in the app under Help › ${h(t.title)}.</p></div>` : '';
    const body = list.map((id) => {
      const t2 = sec[id]; const x = byId.get(id);
      const where = t2 ? (t2.match(/^Where: (.*)$/m) || [, ''])[1] : '';
      const summary = t2 ? (t2.match(/^Summary: (.*)$/m) || [, ''])[1] : '';
      const rel = t2 ? (t2.match(/^Related: (.*)$/m) || [, ''])[1].split(/[\s,]+/).filter((r) => chapterOf[r]) : [];
      const art = x ? poster(x, inv, jsonOr(path.join(INFO, 'cards', `${id}.json`)), jsonOr(path.join(INFO, 'enrich', `${id}.json`)), href).replace(/<a href="index\.html">→ ALL ITEMS<\/a>/, '<a href="#contents">→ CONTENTS</a>').replace(` id="${id}"`, ` id="poster-${id}"`) : '';
      return `<section class="sec" id="${id}"><header><h2>${h(title(id))}</h2>${summary ? `<p class="sum">${inline(summary)}</p>` : ''}${where ? `<p class="where"><span>Where</span> ${inline(where)}</p>` : ''}</header>
${t2 ? md(t2, id) : '<p class="gap">This section has not been written yet.</p>'}
${rel.length ? `<p class="rel"><span>See also</span> ${rel.map((r) => `<a href="#${r}">${h(title(r))}</a>`).join(' · ')}</p>` : ''}
${art ? `<details class="info"><summary>How it works: infographic (${id})</summary><div class="posterwrap">${art}</div></details>` : ''}</section>`;
    }).join('\n');
    const guides = guideFigures(c);
    return `<section class="chapter" id="ch-${c}"><h1><span>Chapter ${n + 1}</span>${h(name)}</h1>${quick}${guides}${body}</section>`;
  }).join('\n');
  let area = ''; const mapHtml = map.map((m) => (m.head ? `${area ? '</ul></div>' : ''}<div class="area"><h3>${h(m.area)}</h3><p class="dim">${h(m.why)}</p><ul>${(area = m.area, '')}` : `<li><b class="ui">${h(m.label)}</b>: ${h(m.what)}</li>`)).join('') + '</ul></div>';
  const date = new Date().toISOString().slice(0, 10);
  const version = json(path.join(ROOT, 'app/src/version.json')).label;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>AquaTrak Manual</title><style>${POSTER_CSS}
:root{--bg:#f6f9fc;--fg:#14202b;--muted:#5b6b78;--line:#d7e1ea;--accent:#0e7490;--card:#fff;--tip:#ecfeff}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#0b141c;--fg:#e4edf5;--muted:#9fb0bf;--line:#22323f;--accent:#38bdf8;--card:#111d27;--tip:#0c2a33}}
body{background:var(--bg);color:var(--fg);font:16px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif}
.doc{max-width:980px;margin:0 auto;padding:24px 16px 80px}
.doc a{color:var(--accent)}.dim{color:var(--muted)}
.cover{padding:48px 0 24px;border-bottom:1px solid var(--line)}.cover h1{font-size:44px;margin:0}.cover p{color:var(--muted);margin:6px 0}
nav.toc ol{padding-left:22px}nav.toc>ol>li{margin:10px 0;font-weight:600}nav.toc ol ol{font-weight:400;columns:2;margin:4px 0}
.chapter>h1{font-size:30px;margin:64px 0 16px;padding-top:16px;border-top:3px solid var(--accent)}.chapter>h1 span{display:block;font-size:14px;letter-spacing:.08em;text-transform:uppercase;color:var(--accent)}
.quick{background:var(--card);border:1px solid var(--line);border-left:4px solid var(--accent);border-radius:10px;padding:12px 18px;margin:0 0 24px}.quick h3{margin:4px 0}
.sec{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px 22px 16px;margin:22px 0}
.sec h2{margin:12px 0 4px;font-size:23px}.sec h3{font-size:17px;margin:18px 0 6px}.sum{font-size:17px;color:var(--muted);margin:0}
.where span,.rel span{display:inline-block;font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--accent);margin-right:6px}
b.ui{background:color-mix(in srgb,var(--accent) 12%,transparent);border-radius:4px;padding:0 4px;font-weight:600}
aside.tip{background:var(--tip);border-radius:8px;padding:8px 12px;margin:10px 0}
code{background:color-mix(in srgb,var(--fg) 8%,transparent);border-radius:4px;padding:0 4px}
.gap{color:#b45309;font-style:italic}
details.info{margin:14px 0 4px}details.info>summary{cursor:pointer;color:var(--accent);font-weight:600}
.guide{margin:0 0 24px}.guide img{width:100%;height:auto;border-radius:12px;border:1px solid var(--line)}.guide figcaption{color:var(--muted);font-size:14px;margin-top:4px}
.posterwrap{margin-top:12px;color:#1F2D35;font:15px/1.4 "Avenir Next","Montserrat","Segoe UI",system-ui,sans-serif;width:min(1600px,calc(100vw - 32px));position:relative;left:50%;transform:translateX(-50%)}.posterwrap .poster{margin:0}
.area{break-inside:avoid;margin:0 0 14px}.areas{columns:2;column-gap:28px}
@media (max-width:700px){nav.toc ol ol,.areas{columns:1}.cover h1{font-size:34px}}
@media print{details.info{display:none}.sec{break-inside:avoid-page;border:none;padding:0}.chapter>h1{break-before:page}body{background:#fff;color:#000}}
</style></head><body>${SPRITE}<div class="doc">
<header class="cover"><h1>AquaTrak</h1><p style="font-size:20px">User manual: aquariums, the Aquadex, AquaCalc Pro and every other feature</p><p>AquaTrak ${h(version)} · built ${date} from the app's own Help &amp; Tutorial and its feature analysis. ${CHAPTERS.length} chapters, ${ORDER.length} sections, ${ORDER.filter(([i]) => byId.has(i)).length} infographics.</p></header>
<nav class="toc" id="contents"><h2>Contents</h2><ol>${toc}<li><a href="#app-map">App map</a></li></ol></nav>
${chapters}
<section class="chapter" id="app-map"><h1><span>Appendix</span>App map</h1><p>Everything the app does, grouped the way Help › App map shows it.</p><div class="areas">${mapHtml}</div></section>
</div></body></html>\n`;
  const out = path.join(MAN, 'AquaTrak-Manual.html');
  const prev = fs.existsSync(out) ? (fs.readFileSync(out, 'utf8').match(/AquaTrak (Beta-[\d.]+) · built/) || [, '01'])[1] : null;
  if (prev && prev !== version) {
    const keep = path.join(MAN, `AquaTrak-Manual-${prev}.html`);
    if (!fs.existsSync(keep)) { fs.copyFileSync(out, keep); console.log(`kept the ${prev} manual as ${path.relative(ROOT, keep)}`); }
  }
  fs.writeFileSync(out, html);
  console.log(`build: master-spec/manual/AquaTrak-Manual.html, ${ORDER.length - missing}/${ORDER.length} sections, ${(html.length / 1024).toFixed(0)} KB`);
}

const GUIDE_CHAPTER = { filter: 'equipment', oxygen: 'equipment', 'tap-water': 'water', 'healthy-tank': 'water', stocking: 'stock',
  feeding: 'stock', disease: 'problems', 'fish-types': 'aquadex', setup: 'aquariums', breeding: 'breeding' };
function guides() {
  const src = rd('app/src/components/guides/GuideButton.tsx');
  return [...src.matchAll(/^\s*'?([\w-]+)'?: \{ label: '([^']+)', alt: '([^']+)' \}/gm)].map(([, key, label, alt]) => ({ key, label, alt }));
}
function guideFigures(chapter) {
  const map = { ...GUIDE_CHAPTER, ...(XTRA.guides || {}) };
  const known = new Set(CHAPTERS.map(([c]) => c));
  return guides().filter((g) => (known.has(map[g.key]) ? map[g.key] : 'stock') === chapter).map((g) => {
    const f = path.join(ROOT, 'app/public/guides', `${g.key}.webp`);
    if (!fs.existsSync(f)) return '';
    return `<figure class="guide" id="guide-${g.key}"><img alt="${h(g.alt)}" src="data:image/webp;base64,${fs.readFileSync(f).toString('base64')}"><figcaption>${h(g.label)}: the same picture opens from the ${h(g.label)} button in the app.</figcaption></figure>`;
  }).join('');
}

function routes() {
  return [...rd('app/src/App.tsx').matchAll(/path="([^"]+)"/g)].map((m) => m[1]).filter((r) => r !== '*');
}
const routeRe = (r) => new RegExp(`^${r.replace(/\{tank\}/g, ':x').split('/').map((seg) => (seg.startsWith(':') ? '[^/]+' : seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('/')}$`);
const pathOnly = (to) => to.replace(/\{tank\}/g, 'T').split(/[?#]/)[0];
function gaps(strict) {
  const ignore = new Set(jsonOr(path.join(MAN, 'gaps-ignore.json')) || []);
  const tut = tutorial(); const map = appMap().filter((m) => !m.head);
  const targets = [...tut.flatMap((c) => [...(c.links || []).map((l) => l.to), ...(c.record || []).filter((r) => r.go).map((r) => r.go)]), ...map.map((m) => m.to)].map(pathOnly);
  const rs = routes();
  const uncovered = rs.filter((r) => !ignore.has(r) && !targets.some((t) => routeRe(r).test(t)));
  const staleMap = map.filter((m) => !rs.some((r) => routeRe(r).test(pathOnly(m.to)))).map((m) => `${m.area} › ${m.label} → ${m.to}`);
  const staleTut = tut.flatMap((c) => [...(c.links || []).map((l) => l.to), ...(c.record || []).filter((r) => r.go).map((r) => r.go)]
    .filter((to) => !rs.some((r) => routeRe(r).test(pathOnly(to)))).map((to) => `${c.id} → ${to}`));
  const staleSec = ORDER.map(([id]) => [id, checkOne(id)]).filter(([, P]) => P.length).map(([id, P]) => `${id}: ${P.join('; ')}`);
  const base = (files) => execFileSync('git', ['log', '-1', '--format=%h', '--', ...files], { cwd: ROOT, encoding: 'utf8' }).trim();
  const helpBase = base(['app/src/data/tutorial.json', 'app/src/screens/HelpMap.tsx']); const manBase = base(['master-spec/manual/sections']);
  const changed = (b) => execFileSync('git', ['diff', '--stat=200', `${b}..HEAD`, '--', 'app/src/screens', 'app/src/components', 'app/src/App.tsx'], { cwd: ROOT, encoding: 'utf8' }).trim();
  const places = execFileSync('grep', ['-rhoE', '<GuideButton guide="[^"]+"', 'app/src', '--include=*.tsx'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
  const say = (t, list) => console.log(`\n## ${t} (${list.length})\n${list.map((x) => `- ${x}`).join('\n') || '- none'}`);
  say('Routes no tutorial chapter or app-map entry reaches', uncovered);
  say('App-map entries whose route no longer exists', staleMap);
  say('Tutorial links and recordings whose route no longer exists', staleTut);
  say('Manual sections that fail check (stale labels or layout)', staleSec);
  say('Guide images and where they show', guides().map((g) => `${g.key}: ${places.filter((p) => p.includes(`"${g.key}"`)).length} screen(s)`));
  console.log(`\n## Help baseline ${helpBase}: changed screens and components since\n${changed(helpBase) || 'none'}`);
  console.log(`\n## Manual baseline ${manBase}: changed screens and components since\n${changed(manBase) || 'none'}`);
  const helpMissing = uncovered.length + staleMap.length + staleTut.length;
  const missing = helpMissing + staleSec.length;
  console.log(`\ngaps: ${missing} to fix (${helpMissing} in Help, ${staleSec.length} in the manual)`);
  if ((strict === 'all' && missing) || (strict === 'help' && helpMissing)) process.exit(1);
}

const PALETTE = { page: 'F4F5F0', card: 'E2F2F3', 'card-edge': 'C8DFE2', banner: '28808E', 'banner-deep': '1F6F7C', check: '3FA9B8',
  ink: '1F2D35', 'ink-muted': '5B6B70', coral: 'E9806A', sage: '8DB596', sand: 'E6D3A8', amber: 'E7B04B', alert: 'D9534F', white: 'FFFFFF' };
const rgbOf = (hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const VARIANTS = new Set(['oxygen']);   // style § 3: allowed 2 × 5 step layout (16:9, so it passes the shape test anyway)
function checkCss(name, css) {
  const P = []; const pal = Object.values(PALETTE).map(rgbOf);
  for (const m of css.matchAll(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g)) {
    const hex = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
    if (!pal.some((p) => dist(p, rgbOf(hex.toUpperCase())) < 1)) P.push(`#${m[1]} is not a palette colour`);
  }
  for (const m of css.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?\s*\)/g)) {
    const c = [+m[1], +m[2], +m[3]]; const a = m[4] === undefined ? 1 : +m[4];
    const okShadow = c.every((v) => v === 0) && a <= 0.15;
    if (!okShadow && !pal.some((p) => dist(p, c) < 1)) P.push(`${m[0]} is not a palette colour (or a black shadow up to .15)`);
  }
  for (const bad of ['text-shadow', 'radial-gradient', 'drop-shadow(0 0', 'glow']) if (css.includes(bad)) P.push(`uses ${bad}`);
  return [...new Set(P)].map((p) => `${name}: ${p}`);
}
async function infocheck(which = 'all') {
  if (!['poster', 'fishbase', 'html', 'guides', 'all'].includes(which)) die('infocheck poster|fishbase|html|guides|all');
  const P = [];
  if (['poster', 'html', 'all'].includes(which)) {
    const { POSTER_CSS: css } = await import(`../../info/tools/poster.mjs?${Date.now()}`);
    P.push(...checkCss('poster.mjs POSTER_CSS', css));
  }
  if (['fishbase', 'html', 'all'].includes(which)) {
    const fb = 'app/scripts/fishbase-rebuild/docs/infographic.html'; const fb2 = 'app/tools/FishBase Rebuild.app/Contents/Resources/docs/infographic.html';
    P.push(...checkCss('FishBase infographic.html', rd(fb)));
    if (rd(fb) !== rd(fb2)) P.push('FishBase infographic.html: the two copies differ (app/scripts/… and app/tools/…/Resources/docs/)');
  }
  if (which !== 'guides') console.log(`html: ${P.length ? `${P.length} problem(s)` : 'ok'}`);
  if (['guides', 'all'].includes(which)) {
    const page = rgbOf(PALETTE.page);
    for (const g of guides()) {
      const f = path.join(ROOT, 'app/public/guides', `${g.key}.webp`); const G = [];
      const [w, hgt] = execFileSync('magick', ['identify', '-format', '%w %h', f], { encoding: 'utf8' }).split(' ').map(Number);
      if (w < 1376) G.push(`width ${w} < 1376`);
      if (!VARIANTS.has(g.key) && Math.abs(w / hgt / (16 / 9) - 1) > 0.03) G.push(`shape ${w}×${hgt} is not 16:9`);
      const pts = [[2, 2], [w - 3, 2], [2, hgt - 3], [w - 3, hgt - 3], [w >> 1, 2], [w >> 1, hgt - 3], [2, hgt >> 1], [w - 3, hgt >> 1]];
      const px = execFileSync('magick', [f, '-format', pts.map(([x, y]) => `%[pixel:p{${x},${y}}]\\n`).join(''), 'info:'], { encoding: 'utf8' }).trim().split('\n')
        .map((s) => (s.match(/\d+/g) || []).slice(0, 3).map(Number));
      const off = px.filter((c) => dist(c, page) > 15).length;
      if (off) G.push(`${off}/8 edge points are not the flat page colour #${PALETTE.page}`);
      const teal = Number(execFileSync('magick', [f, '-resize', '50%', '-fuzz', '8%', '-fill', 'black', '+opaque', `#${PALETTE.banner}`, '-fill', 'white', '-opaque', `#${PALETTE.banner}`, '-format', '%[fx:mean*100]', 'info:'], { encoding: 'utf8' }));
      if (teal < 1) G.push(`banner teal covers ${teal.toFixed(1)}% (< 1%): no teal header banners`);
      console.log(`guide ${g.key}: ${G.length ? G.join('; ') : 'ok'}`);
      P.push(...G.map((x) => `guide ${g.key}: ${x}`));
    }
  }
  if (P.length) { if (which !== 'guides') P.filter((p) => !p.startsWith('guide ')).forEach((p) => console.log(`- ${p}`)); console.log(`infocheck: ${P.length} problem(s)`); process.exit(1); }
  console.log('infocheck: ok');
}

function batch(n) {
  const todo = jsonOr(path.join(MAN, 'todo.json')) || die('no master-spec/manual/todo.json yet (the research part writes it)');
  const want = new Set([...(todo.rewrite || []), ...(todo.new || [])]);
  for (const id of want) if (!chapterOf[id]) die(`todo.json: ${id} is not a section (add new ones to extra.json first)`);
  const list = ORDER.map(([id]) => id).filter((id) => want.has(id)); const per = 20; const count = Math.ceil(list.length / per);
  if (n === 'count') { console.log(count); return; }
  const k = Number(n); if (!(k >= 1)) die('batch N (1-based) or batch count');
  console.log(list.slice((k - 1) * per, k * per).join(',') || '(none: this batch is empty)');
}

function plan(file, task) {
  const f = path.join(ROOT, file || ''); if (!file || !fs.existsSync(f) || !/^T?\d+$/.test(task || '')) die('plan <reverse-engineering/NN-help-MM.md> <task>');
  const n = task.replace(/^T/, ''); let t = fs.readFileSync(f, 'utf8');
  if (new RegExp(`^### T${n} part 1 `, 'm').test(t)) { console.log(`T${n} already has its parts`); return; }
  const todo = jsonOr(path.join(MAN, 'todo.json')) || die('no master-spec/manual/todo.json yet');
  const all = [...(todo.rewrite || []), ...(todo.new || [])]; const per = 20; const count = Math.ceil(all.length / per);
  if (!count) { console.log('todo.json lists no sections: nothing to add'); }
  const parts = Array.from({ length: count }, (_, i) => `### T${n} part ${i + 1} — Manual sections, batch ${i + 1} of ${count}
**PROMPT**
\`\`\`
Write the manual sections of batch ${i + 1}. Get their IDs with: node master-spec/manual/tools/manual.mjs batch ${i + 1}
1. Run: node master-spec/manual/tools/manual.mjs brief <IDs>  for a few sections at a time (one chapter). It prints
   each section's facts and the exact labels on its screens.
2. Write master-spec/manual/sections/<ID>.md for every ID, in the format of the standing prompt. A section listed under
   "rewrite" in master-spec/manual/todo.json exists: rewrite it to match the app now (reverse-engineering/
   ${path.basename(file, '.md')}-changes.md says what changed). Check a doubtful detail in the current code (Read only the lines you need).
3. Run: node master-spec/manual/tools/manual.mjs check <IDs>  and fix what it reports until it prints ok.
\`\`\`
**TEST**
\`\`\`bash
node master-spec/manual/tools/manual.mjs check "$(node master-spec/manual/tools/manual.mjs batch ${i + 1})"
\`\`\`
`).join('\n');
  const marker = `<!-- T${n} parts: added by manual.mjs plan -->`;
  if (!t.includes(marker)) die(`${file} has no "${marker}" line`);
  t = t.replace(marker, count ? `${count} part(s), added by manual.mjs plan from todo.json.\n\n${parts}` : 'No sections to write: todo.json is empty.');
  fs.writeFileSync(f, t);
  console.log(`added ${count} part(s) to T${n}`);
}

const [cmd, a] = process.argv.slice(2);
if (cmd === 'brief') brief(a); else if (cmd === 'check') check(a); else if (cmd === 'build') build();
else if (cmd === 'gaps') gaps(a === '--strict' ? 'all' : a === '--help' ? 'help' : '');
else if (cmd === 'plan') plan(a, process.argv[4]); else if (cmd === 'infocheck') await infocheck(a); else if (cmd === 'batch') batch(a);
else die('usage: manual.mjs brief IDs | check IDs|all | build | gaps [--strict] | infocheck [html|guides|all] | batch N|count');
