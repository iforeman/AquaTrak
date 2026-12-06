import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, statSync, createReadStream, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, extname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { build, preview } from "vite";

const VIEW = [1280, 800];
const OUT = [1024, 640];
const TANK = "seed-display-450";
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const app = new URL("..", import.meta.url).pathname;
const only = process.argv[2];
const { chapters } = JSON.parse(readFileSync(join(app, "src/data/tutorial.json"), "utf8"));
const outDir = join(app, "public/tutorial");
mkdirSync(outDir, { recursive: true });
if (spawnSync("ffmpeg", ["-version"]).status !== 0) throw new Error("ffmpeg is needed: brew install ffmpeg");

const db = new DatabaseSync(":memory:");
const migrations = join(app, "src-tauri/migrations");
for (const f of readdirSync(migrations).sort()) db.exec(readFileSync(join(migrations, f), "utf8"));
db.exec(readFileSync(join(app, "scripts/seed/sample.sql"), "utf8"));
db.exec("INSERT OR REPLACE INTO settings (key, value) VALUES ('welcome_done','1'), ('startup_due_prompt','0'), ('tank.default','" + TANK + "')");

const STUB = "\0plugin-sql";
const TYPES = { ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png" };
const bridge = {
  name: "record-tutorial-sql",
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
      } finally { window.__sql.busy--; window.__sql.last = Date.now(); }
    };
    const client = { select: (sql, params) => call("select", sql, params), execute: (sql, params) => call("execute", sql, params) };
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
          if (kind === "select") return res.end(JSON.stringify(stmt.all(...bound)));
          const r = stmt.run(...bound);
          res.end(JSON.stringify({ rowsAffected: Number(r.changes), lastInsertId: Number(r.lastInsertRowid) }));
        } catch (e) { res.statusCode = 500; res.end(String(e)); }
      });
    });
    server.middlewares.use("/__res", (req, res) => {
      const file = join(app, "src-tauri/resources", decodeURIComponent(req.url.split("?")[0]));
      if (!file.startsWith(join(app, "src-tauri/resources")) || !existsSync(file) || !statSync(file).isFile()) { res.statusCode = 404; return res.end(); }
      res.setHeader("Content-Type", TYPES[extname(file).toLowerCase()] ?? "application/octet-stream");
      createReadStream(file).pipe(res);
    });
  },
};

const TAURI = `window.__TAURI_INTERNALS__ = {
  metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main" } },
  transformCallback: (cb) => { const id = Math.random(); window["_" + id] = cb; return id; },
  convertFileSrc: (p) => p,
  invoke: async (cmd) => cmd === "install_species_images" ? "/__res/species-images" : cmd === "install_plant_images" ? "/__res/plant-images" : null,
};`;

async function devtools(url) {
  const ws = new WebSocket(url);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  const pending = new Map(), listeners = [];
  let id = 0;
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.method) { for (const l of listeners) l(m); return; }
    const p = pending.get(m.id);
    if (!p) return;
    pending.delete(m.id);
    m.error ? p.no(new Error(m.error.message)) : p.ok(m.result);
  };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { pending.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  return { send, on: (f) => listeners.push(f), close: () => ws.close() };
}

const READY = `(() => { const m = document.querySelector("main"), q = window.__sql;
  return !!m && !!q && q.busy === 0 && Date.now() - q.last > 300 && !/Loading/.test(m.textContent); })()`;

const POINTER = (text, click) => `(async () => {
  const want = ${JSON.stringify(text)};
  const el = [...document.querySelectorAll("button, a, label, [role=tab]")].find((e) => e.textContent.trim() === want)
    ?? [...document.querySelectorAll("button, a, label")].find((e) => e.textContent.includes(want));
  if (!el) return false;
  el.scrollIntoView({ block: "center", behavior: "smooth" });
  await new Promise((r) => setTimeout(r, 500));
  const b = el.getBoundingClientRect();
  let dot = document.getElementById("__dot");
  if (!dot) { dot = document.createElement("div"); dot.id = "__dot";
    dot.style.cssText = "position:fixed;z-index:99999;width:28px;height:28px;margin:-14px 0 0 -14px;border-radius:50%;background:rgba(0,150,200,.35);border:2px solid rgba(0,120,170,.9);pointer-events:none;transition:left .6s ease,top .6s ease,transform .2s;left:50%;top:50%";
    document.body.appendChild(dot); }
  dot.style.left = (b.left + b.width / 2) + "px"; dot.style.top = (b.top + b.height / 2) + "px";
  await new Promise((r) => setTimeout(r, 700));
  dot.style.transform = "scale(.7)"; await new Promise((r) => setTimeout(r, 200)); dot.style.transform = "scale(1)";
  ${click ? "el.click();" : ""}
  return true;
})()`;

const TYPE = (into, text) => `(async () => {
  const want = ${JSON.stringify(into)};
  const el = [...document.querySelectorAll("input, textarea")].find((e) => (e.placeholder ?? "").includes(want) || (e.getAttribute("aria-label") ?? "").includes(want));
  if (!el) return false;
  el.focus();
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  for (const ch of ${JSON.stringify(text)}) { set.call(el, el.value + ch); el.dispatchEvent(new Event("input", { bubbles: true })); await new Promise((r) => setTimeout(r, 160)); }
  return true;
})()`;

const tmp = mkdtempSync(join(tmpdir(), "record-tutorial-"));
let server, chrome, cdp, failed = 0;
try {
  const shared = { root: app, logLevel: "error", plugins: [bridge], build: { outDir: join(tmp, "dist"), emptyOutDir: true } };
  await build(shared);
  server = await preview({ ...shared, preview: { port: 4376 } });
  const base = server.resolvedUrls.local[0].replace(/\/$/, "");
  chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${join(tmp, "chrome")}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const wsUrl = await new Promise((ok, no) => {
    chrome.on("error", () => no(new Error(`Can't start Chrome at ${CHROME}`)));
    let err = "";
    chrome.stderr.on("data", (d) => { err += d; const m = err.match(/ws:\/\/\S+/); if (m) ok(m[0]); });
  });
  cdp = await devtools(wsUrl);
  const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
  const page = (m, p) => cdp.send(m, p, sessionId);
  const run = async (expression) => {
    const r = await page("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const settle = async () => { for (let t = 0; t < 100 && !(await run(READY).catch(() => false)); t++) await sleep(100); await sleep(300); };
  await page("Page.enable");
  await page("Page.addScriptToEvaluateOnNewDocument", { source: TAURI });
  await page("Emulation.setDeviceMetricsOverride", { width: VIEW[0], height: VIEW[1], deviceScaleFactor: 1, mobile: false });

  let frames = null;
  cdp.on((m) => {
    if (m.method !== "Page.screencastFrame" || m.sessionId !== sessionId) return;
    void page("Page.screencastFrameAck", { sessionId: m.params.sessionId });
    if (frames) frames.push({ t: m.params.metadata.timestamp, data: m.params.data });
  });

  for (const ch of chapters.filter((c) => !only || c.id === only)) {
    const steps = ch.record.map((s) => JSON.parse(JSON.stringify(s).split("{tank}").join(TANK)));
    const first = steps.find((s) => s.go);
    await page("Page.navigate", { url: base + (first?.go ?? "/") });
    await settle();
    frames = [];
    await page("Page.startScreencast", { format: "jpeg", quality: 80, maxWidth: VIEW[0], maxHeight: VIEW[1], everyNthFrame: 1 });
    await sleep(400);
    for (const s of steps) {
      if (s === first) { await sleep(600); continue; }
      if (s.go) {
        await run(`history.pushState({}, "", ${JSON.stringify(s.go)}); dispatchEvent(new PopStateEvent("popstate")); document.querySelector("main")?.scrollTo(0, 0); true`);
        await settle();
      } else if (s.wait) await sleep(s.wait);
      else if (s.scroll) { await run(`(document.querySelector("main") ?? document.scrollingElement).scrollBy({ top: ${s.scroll}, behavior: "smooth" }); true`); await sleep(700); }
      else if (s.click || s.hover) { if (!(await run(POINTER(s.click ?? s.hover, !!s.click)))) console.log(`  ${ch.id}: no "${s.click ?? s.hover}" on the page`); await settle(); }
      else if (s.type) { if (!(await run(TYPE(s.type.into, s.type.text)))) console.log(`  ${ch.id}: no field "${s.type.into}"`); await settle(); }
    }
    await sleep(600);
    await page("Page.stopScreencast");
    const end = Date.now() / 1000;
    const got = frames; frames = null;
    if (got.length < 2) { console.log(`FAIL ${ch.id}: no frames`); failed++; continue; }

    const dir = join(tmp, ch.id);
    mkdirSync(dir, { recursive: true });
    const list = [];
    got.forEach((f, i) => {
      const name = `f${String(i).padStart(5, "0")}.jpg`;
      writeFileSync(join(dir, name), Buffer.from(f.data, "base64"));
      const next = got[i + 1]?.t ?? Math.max(f.t + 0.5, end);
      list.push(`file '${name}'`, `duration ${Math.max(0.04, next - f.t).toFixed(3)}`);
    });
    list.push(`file 'f${String(got.length - 1).padStart(5, "0")}.jpg'`);
    writeFileSync(join(dir, "list.txt"), list.join("\n") + "\n");
    const mp4 = join(outDir, `${ch.id}.mp4`);
    const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", "list.txt",
      "-vf", `scale=${OUT[0]}:${OUT[1]}:flags=lanczos,fps=15,format=yuv420p`, "-c:v", "libx264", "-preset", "slow", "-crf", "28",
      "-movflags", "+faststart", "-an", mp4], { cwd: dir, encoding: "utf8" });
    if (r.status !== 0) { console.log(`FAIL ${ch.id}: ffmpeg ${r.stderr}`); failed++; continue; }
    console.log(`${ch.id}.mp4  ${(statSync(mp4).size / 1024).toFixed(0)} KB, ${got.length} frames`);
  }
} catch (e) {
  console.error(e.message);
  failed = failed || 1;
} finally {
  cdp?.close();
  if (chrome) { chrome.kill(); await Promise.race([new Promise((r) => chrome.once("exit", r)), new Promise((r) => setTimeout(r, 5000))]); }
  await server?.close();
  db.close();
  for (let i = 0; i < 10; i++) { try { rmSync(tmp, { recursive: true, force: true }); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
}
process.exit(failed ? 1 : 0);
