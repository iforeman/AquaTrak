import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { build, preview } from "vite";

const SIZES = [[744, 1133], [1024, 768], [1280, 800], [1440, 900], [1920, 1080]];
const TANK = "seed-amazon-240"; // the sample tank with the most data
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const app = new URL("..", import.meta.url).pathname;
const style = process.env.STYLE || "drafting";
const mode = process.env.MODE === "dark" ? "dark" : "light";
if (!["drafting", "aquatrak", "lab", "tidemark"].includes(style)) {
  console.error(`STYLE must be drafting, aquatrak, lab or tidemark, not ${style}`);
  process.exit(1);
}
const accent = "periwinkle";
const LOOK = `try {
  localStorage.setItem("appearance", ${JSON.stringify(JSON.stringify({ style, mode, accent, v: 2 }))});
  localStorage.setItem("appearance-boot", ${JSON.stringify(JSON.stringify({ style, palette: `${style}-${mode}`, scheme: mode, accent }))});
} catch {}`;
console.log(`style ${style}, mode ${mode}`);

const source = readFileSync(join(app, "src/App.tsx"), "utf8");
const fill = { ":id": TANK, ":kind": "tank", ":slug": null, ":chapter": "aquadex" };
const paths = ["/", ...[...source.matchAll(/path="(\/[^"]+)"/g)].map((m) => m[1])].filter((p, i, a) => p !== "/" || i === a.indexOf(p));

const db = new DatabaseSync(":memory:");
const migrations = join(app, "src-tauri/migrations");
for (const f of readdirSync(migrations).sort()) db.exec(readFileSync(join(migrations, f), "utf8"));
db.exec(readFileSync(join(app, "scripts/seed/sample.sql"), "utf8"));

const STUB = "\0plugin-sql";
const sqlBridge = {
  name: "check-widths-sql",
  enforce: "pre",
  resolveId: (id) => (id === "@tauri-apps/plugin-sql" ? STUB : null),
  load: (id) => id === STUB ? `
    window.__sql = { busy: 0, last: 0 };
    const call = async (kind, sql, params = []) => {
      window.__sql.busy++;
      try {
        const r = await fetch("/__sql", { method: "POST", body: JSON.stringify({ kind, sql, params }) });
        if (!r.ok) throw new Error(await r.text());
        return await r.json();
      } finally {
        window.__sql.busy--;
        window.__sql.last = Date.now();
      }
    };
    const client = {
      select: (sql, params) => call("select", sql, params),
      execute: (sql, params) => call("execute", sql, params),
    };
    export default { load: async () => client, get: () => client };` : null,
  configurePreviewServer(server) {
    server.middlewares.use("/__sql", (req, res) => {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        try {
          const { kind, sql, params } = JSON.parse(body);
          const stmt = db.prepare(sql.replace(/\$(\d+)/g, "?$1"));
          const bound = params.map((p) => (typeof p === "boolean" ? Number(p) : p));
          const r = kind === "select" ? stmt.all(...bound) : Number(stmt.run(...bound).changes);
          res.end(JSON.stringify(r));
        } catch (e) {
          res.statusCode = 500;
          res.end(String(e));
        }
      });
    });
  },
};

async function devtools(url) {
  const ws = new WebSocket(url);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  const pending = new Map();
  let id = 0;
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    const p = pending.get(m.id);
    if (!p) return;
    pending.delete(m.id);
    m.error ? p.no(new Error(m.error.message)) : p.ok(m.result);
  };
  const send = (method, params = {}, sessionId) =>
    new Promise((ok, no) => {
      pending.set(++id, { ok, no });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  return { send, close: () => ws.close() };
}

const MEASURE = `(() => {
  const main = document.querySelector("main");
  const edge = main.getBoundingClientRect().left + main.clientWidth;
  const scrolls = (e) => { for (let p = e.parentElement; p && p !== main; p = p.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(p).overflowX)) return true; return false; };
  const wide = [...main.querySelectorAll("*")].filter((e) => e.getBoundingClientRect().right > edge + 1 && !scrolls(e));
  return {
    page: document.documentElement.scrollWidth - innerWidth,
    main: main.scrollWidth - main.clientWidth,
    // a table that scrolls inside its own box hides its last columns, usually the buttons
    // (past water tests has a column per parameter tested and no buttons, so it may scroll)
    cut: [...main.querySelectorAll('table:not([aria-label="Past water tests"])')].filter((t) => { const b = t.parentElement; return b.scrollWidth > b.clientWidth + 1 && /auto|scroll|hidden/.test(getComputedStyle(b).overflowX); })
      .map((t) => (t.getAttribute("aria-label") ?? t.textContent.slice(0, 30)) + " +" + (t.parentElement.scrollWidth - t.parentElement.clientWidth)).slice(0, 4),
    tall: document.documentElement.scrollHeight - innerHeight,
    wide: wide.slice(0, 3).map((e) => e.tagName.toLowerCase() + " " + String(e.className.baseVal ?? e.className).slice(0, 60)),
  };
})()`;

const DENSITY = `(() => {
  const main = document.querySelector("main"), cs = getComputedStyle(main), box = main.getBoundingClientRect();
  const inner = main.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const root = [...main.children].filter((e) => !e.hasAttribute("data-print-hide") && e.offsetWidth).at(-1);
  const rows = [...main.querySelectorAll("tbody tr, li, article, [data-row]")].filter((e) => e.offsetHeight > 8 && !e.closest("nav"));
  const tops = rows.map((e) => e.getBoundingClientRect().top - box.top + main.scrollTop);
  const rootCs = root && getComputedStyle(root);
  const tallest = (sel) => Math.max(0, ...[...main.querySelectorAll(sel)].map((e) => e.offsetHeight));
  return {
    header: tallest("[data-page-header]"),
    bar: tallest("[data-filter-toolbar]"),
    used: root ? Math.round(100 * (root.clientWidth - parseFloat(rootCs.paddingLeft) - parseFloat(rootCs.paddingRight)) / inner) : 0,
    height: main.scrollHeight,
    firstRow: tops.length ? Math.round(Math.min(...tops)) : null,
    rowsAbove: tops.filter((t) => t < main.clientHeight).length,
    wrapped: [...main.querySelectorAll("th, td")].filter((e) => e.children.length === 0 && e.offsetHeight > 60).length,
  };
})()`;

const READY = `(() => {
  const m = document.querySelector("main"), q = window.__sql;
  return !!m && !!q && q.last > 0 && q.busy === 0 && Date.now() - q.last > 200 && !/Loading/.test(m.textContent);
})()`;

const tmp = mkdtempSync(join(tmpdir(), "check-widths-"));
const outDir = join(tmp, "dist");
let server, chrome, cdp, failed = 0;

try {
  const shared = { root: app, logLevel: "error", plugins: [sqlBridge], build: { outDir, emptyOutDir: true } };
  await build(shared);
  server = await preview({ ...shared, preview: { port: 4375 } });
  const base = server.resolvedUrls.local[0].replace(/\/$/, "");

  chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${join(tmp, "chrome")}`, "--no-first-run", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const wsUrl = await new Promise((ok, no) => {
    chrome.on("error", () => no(new Error(`Can't start Chrome at ${CHROME} (set CHROME to another path)`)));
    let err = "";
    chrome.stderr.on("data", (d) => { err += d; const m = err.match(/ws:\/\/\S+/); if (m) ok(m[0]); });
  });

  cdp = await devtools(wsUrl);
  const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
  const page = (method, params) => cdp.send(method, params, sessionId);
  const run = async (expression) => {
    const r = await page("Runtime.evaluate", { expression, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };

  const open = async (path) => {
    await page("Page.navigate", { url: base + path });
    for (let t = 0; t < 100 && !(await run(`location.pathname === ${JSON.stringify(path)} && ${READY}`).catch(() => false)); t++) await new Promise((r) => setTimeout(r, 100));
    await new Promise((r) => setTimeout(r, 250)); // images and charts settle
  };

  const size = (width, height) => page("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });

  await page("Page.enable");
  await page("Page.addScriptToEvaluateOnNewDocument", { source: LOOK });
  await size(...SIZES[0]);
  await open("/aquadex");
  fill[":slug"] = (await run(`document.querySelector('main a[href^="/aquadex/"]')?.getAttribute("href").split("/").pop()`)) ?? "none";

  if (process.env.AUDIT || process.env.LIMITS) {
    const dir = process.env.AUDIT, limits = process.env.LIMITS ? JSON.parse(readFileSync(process.env.LIMITS, "utf8")) : null;
    if (dir) mkdirSync(dir, { recursive: true });
    const out = {};
    for (const route of limits ? Object.keys(limits) : paths) {
      if (!paths.includes(route)) throw new Error(`LIMITS names ${route}, which App.tsx doesn't have`);
      const path = route.replace(/:\w+/g, (k) => fill[k]);
      await size(1440, 900);
      await open(path);
      const m = (out[route] = await run(DENSITY));
      if (dir) {
        const shot = await page("Page.captureScreenshot", { format: "png" });
        writeFileSync(join(dir, `${route.replace(/[/:]+/g, "_")}.png`), Buffer.from(shot.data, "base64"));
      }
      await size(1920, 1080);
      await new Promise((r) => setTimeout(r, 400));
      if (dir) {
        const big = await page("Page.captureScreenshot", { format: "png" });
        mkdirSync(join(dir, "1920"), { recursive: true });
        writeFileSync(join(dir, "1920", `${route.replace(/[/:]+/g, "_")}.png`), Buffer.from(big.data, "base64"));
      }
      m.used1920 = (await run(DENSITY)).used;
      if (!limits) continue;
      const max = { header: 57, bar: 48, ...limits[route] }, min = { used: max.used ?? 98, used1920: max.used ?? 98, rowsAbove: max.rowsAbove ?? 0 };
      delete max.used; delete max.rowsAbove;
      const broken = [
        ...Object.entries(min).filter(([k, v]) => m[k] < v).map(([k, v]) => `${k} ${m[k]} (at least ${v})`),
        ...Object.entries(max).filter(([k, v]) => m[k] === null || m[k] > v).map(([k, v]) => `${k} ${m[k]} (at most ${v})`),
      ];
      if (broken.length) { failed++; console.log(`FAIL ${path}  ${broken.join(", ")}`); }
    }
    if (dir) writeFileSync(join(dir, "metrics.json"), JSON.stringify(out, null, 1));
    console.table(out);
  } else for (const [width, height] of SIZES) {
    await size(width, height);
    let bad = 0;
    for (const route of paths) {
      const path = route.replace(/:\w+/g, (k) => fill[k]);
      await open(path);
      const m = await run(MEASURE);
      const cut = width >= 1280 ? m.cut : [];
      if (m.page > 0 || m.main > 0 || cut.length || m.tall > 0) {
        bad++;
        console.log(`FAIL ${width}px ${path}  page +${m.page}px, main +${m.main}px, window taller +${m.tall}px  ${[...m.wide, ...cut.map((t) => `cut-off table: ${t}`)].join(" | ")}`);
      }
    }

    await run(`document.querySelector("main").insertAdjacentHTML("beforeend", '<div style="width:${width * 2}px;height:1px"></div>')`);
    const probe = await run(MEASURE);
    if (probe.main <= 0 || probe.wide.length === 0) throw new Error(`self-check failed at ${width}px: a too-wide block went unnoticed`);

    console.log(bad ? `${width}px: ${bad} of ${paths.length} routes overflow` : `${width}px: all ${paths.length} routes fit`);
    failed += bad;
  }
} catch (e) {
  console.error(e.message);
  failed = failed || 1;
} finally {
  cdp?.close();
  if (chrome) {
    chrome.kill();
    await Promise.race([
      new Promise((r) => chrome.once("exit", r)),
      new Promise((r) => setTimeout(r, 5000)),
    ]);
  }
  await server?.close();
  db.close();
  for (let i = 0; i < 10; i++) {
    try {
      rmSync(tmp, { recursive: true, force: true });
      break;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
}
process.exit(failed ? 1 : 0);
