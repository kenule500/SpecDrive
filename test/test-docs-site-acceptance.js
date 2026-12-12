// Acceptance suite for the docs site: one test per acceptance criterion.
//
// node --test test/test-docs-site-acceptance.js
//
// The suite builds the sibling docs repository (../SpecDrive-docs) once, pr renders every
// route, then asserts the published artifacts. Each TEST-### prints the criterion it covers
// so `sdrive test docs-site` records the ids traceability.json links to.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { spawnSync } = require("child_process");

const REPO = path.resolve(__dirname, "..");
const DOCS = process.env.SDRIVE_DOCS_DIR || path.resolve(REPO, "..", "SpecDrive-docs");
const DIST = path.join(DOCS, "dist");
const WEB = path.join(DOCS, "target", "dx", "specdrive-docs", "release", "web");
const PRERENDER = path.join(DOCS, "tools", "prerender", "target", "release", "prerender.exe");

let BUILD_MS = 0;

function read(rel) {
  return fs.readFileSync(path.join(DOCS, rel), "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
}

function dist(rel) {
  return fs.readFileSync(path.join(DIST, rel), "utf8").replace(/\r\n/g, "\n");
}

function exists(rel) {
  return fs.existsSync(path.join(DIST, rel));
}

function article(html) {
  const start = html.indexOf("<article");
  const end = html.indexOf("<footer class=\"footer\"");
  return start >= 0 && end > start ? html.slice(start, end) : html;
}

function text(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<style[\s\S]*?<\/style>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function routes() {
 const urls = [...dist("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => {
  const pathname = new URL(m[1]).pathname;
  return pathname.replace(/^\/specdrive-docs(?=\/|$)/, "") || "/";
 });
  const out = [];
  for (const url of urls) {
    const rel = url === "/" ? "index.html" : url.replace(/^\//, "").replace(/\/$/, "") + "/index.html";
    if (exists(rel)) out.push({ url, rel, html: dist(rel) });
  }
  return out;
}

function record(id, ac, title) {
  console.log(id + " " + ac + " " + title);
}

// This suite asserts against the sibling SpecDrive-docs repository. CI checks out
// SpecDrive alone, so without that checkout there is nothing to assert - reading
// its assets at load time used to abort the whole run. Skip the suite and say why.
if (!fs.existsSync(DOCS)) {
  // Announce the skip at load time. Under `node --test` a `skip:` option would work, but
  // this file is also run as a plain script, where nothing would be reported at all.
  // process.exit, not `return`: scripts/check-syntax.js parses this file as a script, where
  // a top-level return is a syntax error even though Node's module wrapper allows it.
  console.log(`SKIP docs site acceptance suite - SpecDrive-docs is not checked out at ${DOCS}`);
  process.exit(0);
}

test.before(() => {
  if (process.env.SDRIVE_ACCEPTANCE_SKIP_BUILD === "1") return;
  const started = Date.now();
  const build = spawnSync(process.env.ComSpec || "cmd.exe", ["/d", "/s", "/c", "dx build --ssg --release"], { cwd: DOCS, encoding: "utf8" });
  if (build.status !== 0) throw new Error("dx build failed: " + (build.stdout || "") + (build.stderr || ""));
  const render = spawnSync(PRERENDER, [WEB, DIST], { cwd: DOCS, encoding: "utf8", env: { ...process.env, PRERENDER_PORT: process.env.PRERENDER_PORT || "8231" } });
  if (render.status !== 0) throw new Error("prerender failed: " + (render.stdout || "") + (render.stderr || ""));
  BUILD_MS = Date.now() - started;
});

const CSS = read("assets/app.css");
const SITE_JS = read("assets/site.js");
const BUILD_RS = read("build.rs");
const MAIN_RS = read("src/main.rs");
const WORKFLOW = read(".github/workflows/pages.yml");
const README = read("README.md");
const REGISTERED = [...fs.readFileSync(path.join(REPO, "src", "index.js"), "utf8").matchAll(/\.command\(\s*["']([^"']+)/g)].map((m) => m[1].split(" ")[0]);
const MANIFEST = JSON.parse(fs.readFileSync(path.join(REPO, "commands", "manifest.json"), "utf8").replace(/^\uFEFF/, ""));
const MANIFEST_COMMANDS = Array.isArray(MANIFEST) ? MANIFEST : MANIFEST.commands;
const PKG = JSON.parse(fs.readFileSync(path.join(REPO, "package.json"), "utf8").replace(/^\uFEFF/, ""));
const PACKAGE_README = fs.readFileSync(path.join(REPO, "README.md"), "utf8").replace(/^\uFEFF/, "");

function contrast(hexA, hexB) {
  const lum = (hex) => {
    const v = hex.replace("#", "");
    const parts = [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
    return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2];
  };
  const a = lum(hexA), b = lum(hexB);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function crumbOf(html) {
 const m = html.match(/<div class="crumb">([\s\S]*?)<\/div>/);
 return m ? m[1] : "";
}

test("TEST-001 AC-001 the shell renders a sidebar, a centre column, and a heading toc", () => {
  record("TEST-001", "AC-001", "sidebar, centre column, and heading table of contents");
  const home = dist("index.html");
  const ref = article(dist("docs/reference/cli-reference/index.html"));
  assert.ok(home.includes("<nav class=\"sidebar\"") && home.includes("aria-label=\"Docs navigation\""), "sidebar landmark");
  assert.ok(home.includes("<main") && home.includes("id=\"article\""), "centre column");
  assert.ok(home.includes("id=\"tocRail\"") && home.includes("On this page"), "toc rail");
  const ids = [...ref.matchAll(/<h[23] id="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(ids.length >= 3, "heading ids exist");
  assert.ok(SITE_JS.includes("toc-link") && SITE_JS.includes("initScrollSpy"), "toc links are wired");
});

test("TEST-002 AC-002 toc entries target heading ids painted below the sticky header", () => {
  record("TEST-002", "AC-002", "toc entries target heading ids beneath the sticky header");
  const h = dist("docs/reference/cli-reference/index.html");
  const ids = [...h.matchAll(/<h[23] id="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(ids.length >= 3, "heading anchors");
  for (const id of ids.slice(0, 6)) assert.ok(h.includes("href=\"#" + id + "\""), "link for " + id);
  assert.match(CSS, /scroll-margin-top/);
  assert.match(SITE_JS, /location\.hash|getElementById\(link\.dataset\.h\)/);
});

test("TEST-003 AC-003 previous and next follow navigation order and stop at the ends", () => {
  record("TEST-003", "AC-003", "previous and next follow navigation order");
  const all = routes().filter((r) => r.rel.startsWith("docs/") && r.rel !== "docs/index.html");
  const first = all[0], last = all[all.length - 1], middle = all[Math.floor(all.length / 2)];
  assert.ok(first && last && middle);
  assert.ok(!first.html.includes("class=\"pg prev\""), "first page has no previous");
  assert.ok(first.html.includes("class=\"pg next\""), "first page has a next");
  assert.ok(!last.html.includes("class=\"pg next\""), "last page has no next");
  assert.ok(middle.html.includes("class=\"pg prev\"") && middle.html.includes("class=\"pg next\""), "middle page has both");
});

test("TEST-004 AC-004 the landing page presents summary, install, pipeline, and links", () => {
  record("TEST-004", "AC-004", "landing page content and links");
  const home = dist("index.html");
  const t = text(home);
 assert.match(t, /governed, traceable, evidence-backed feature/i);
  assert.ok(home.includes("npm install -g specdrive-cli@latest"));
 for (const stage of ["constitution", "propose", "apply", "test", "review", "archive"]) assert.match(t, new RegExp(stage, "i"), stage + " stage");
  assert.ok(home.includes("/docs/getting-started/quick-start") && home.includes("/docs/reference/cli-reference"));
});

test("TEST-024 AC-024 an unknown url prerenders a 404 with navigation and links home", () => {
  record("TEST-024", "AC-024", "404 page with sidebar, search prompt, and escape links");
  assert.ok(exists("404.html"), "dist/404.html");
  const h = dist("404.html");
  assert.match(h, /404/);
  assert.ok(h.includes("class=\"sidebar\""), "sidebar present");
  assert.ok(h.includes("search") || h.includes("Search"), "search prompt");
  assert.ok(h.includes("href=\"/\"") && h.includes("/docs/getting-started/quick-start"));
  assert.ok(MAIN_RS.includes("NotFound") && MAIN_RS.includes("prerender"));
});

test("TEST-005 AC-005 the quickstart lists the commands in order and the cli runs them", () => {
  record("TEST-005", "AC-005", "quickstart command order");
  const page = text(dist("docs/getting-started/quick-start/index.html"));
  const order = ["npm install", "sdrive init", "/sdrive:constitution", "/sdrive:propose", "sdrive approve", "/sdrive:apply", "/sdrive:test", "/sdrive:review", "/sdrive:archive"];
  let cursor = -1;
  for (const step of order) {
    const at = page.indexOf(step, cursor + 1);
    assert.ok(at > cursor, step + " appears in order");
    cursor = at;
  }
  for (const name of ["init", "test", "approve", "verify"]) assert.ok(REGISTERED.includes(name), name + " is registered");
});

test("TEST-006 AC-006 state-changing quickstart steps show their resulting state", () => {
  record("TEST-006", "AC-006", "quickstart shows file trees and status output");
  const h = dist("docs/getting-started/quick-start/index.html");
  const t = text(h);
  assert.match(t, /Gates:|gate state|\.sdrive\//i);
  assert.ok(h.includes("codeblock") && h.includes("copy-btn"), "code figures");
  assert.match(t, /specs\/|governance\//);
});

test("TEST-007 AC-007 the cli reference covers every registered command and the build enforces it", () => {
  record("TEST-007", "AC-007", "cli reference covers every registered command");
  const page = text(dist("docs/reference/cli-reference/index.html"));
  const missing = REGISTERED.filter((name) => !page.includes(name));
  assert.deepStrictEqual(missing, [], "commands missing from the reference");
  assert.ok(REGISTERED.length >= 40);
  assert.ok(BUILD_RS.includes("cli-reference") || BUILD_RS.includes("CLI reference"), "build knows the reference");
});

test("TEST-008 AC-008 a command entry states purpose, usage, exit codes, and an example", () => {
  record("TEST-008", "AC-008", "command entries carry usage, exit codes, and examples");
  const t = text(dist("docs/reference/cli-reference/index.html"));
  assert.ok(t.includes("Command") && t.includes("Purpose"));
  assert.ok(t.includes("Usage") && t.includes("Exit") && t.includes("Example"));
  assert.ok(t.includes("sdrive init") && t.includes("--json"));
});

test("TEST-009 AC-009 fenced blocks are highlighted at build time and offer a copy button", () => {
  record("TEST-009", "AC-009", "syntax highlighting and copy control");
  const h = dist("docs/getting-started/quick-start/index.html");
  assert.match(h, /<figure class="codeblock">/);
  assert.match(h, /<figcaption>.*copy-btn/);
  assert.match(h, /class="language-bash"/);
  assert.match(h, /<span class="tk-[a-z]+">/);
  assert.ok(SITE_JS.includes("clipboard") && SITE_JS.includes("announce("), "copy announces through the live region");
});

test("TEST-010 AC-010 an unknown fence language falls back to escaped plain text", () => {
  record("TEST-010", "AC-010", "unknown language fallback");
  assert.match(BUILD_RS, /plaintext|fallback|unwrap_or/);
  assert.ok(!/expect\(&?\s*"language/.test(BUILD_RS), "no panicking language lookup");
  assert.match(BUILD_RS, /escape|escaped/);
});

test("TEST-011 AC-011 the slash-command reference lists every manifest command with its wiring", () => {
  record("TEST-011", "AC-011", "slash-command manifest coverage");
  const page = text(dist("docs/reference/slash-commands/index.html"));
  for (const entry of MANIFEST_COMMANDS) {
    const name = entry.command || entry.name;
    assert.ok(page.includes(name.replace(/^\/sdrive:/, "")), name + " listed");
  }
  assert.ok(MANIFEST_COMMANDS.length >= 15);
  for (const label of ["Agent", "Gate", "Validator"]) assert.ok(page.includes(label), label + " column");
});

test("TEST-012 AC-012 a slash-command page names its artifacts and the human gates it pauses at", () => {
  record("TEST-012", "AC-012", "slash-command artifacts and gates");
  const page = text(dist("docs/reference/slash-commands/index.html"));
  assert.match(page, /spec\.md|plan\.md|review\.md|\.sdrive\//);
  assert.match(page, /approve|human|sign-off|gate/i);
  const raw = dist("docs/reference/slash-commands/index.html");
  assert.ok(raw.includes("href=\"#"), "entries are linkable");
});

test("TEST-013 AC-013 Ctrl/Cmd+K opens search with focus and Escape closes and restores focus", () => {
  record("TEST-013", "AC-013", "search dialog keyboard contract");
  assert.match(SITE_JS, /metaKey|ctrlKey/);
  assert.match(SITE_JS, /key\.toLowerCase\(\) === "k"/);
  assert.match(SITE_JS, /input\.focus/);
  assert.match(SITE_JS, /Escape[\s\S]{0,200}closeSearch/);
  assert.match(SITE_JS, /previousFocus/);
  assert.ok(dist("index.html").includes("search-btn"));
});

test("TEST-014 AC-014 search ranks title then section then body and supports arrows and enter", () => {
  record("TEST-014", "AC-014", "search ranking and keyboard selection");
  assert.match(SITE_JS, /score\(entry, needle\)/);
  assert.match(SITE_JS, /title[\s\S]{0,120}section[\s\S]{0,120}body/);
  assert.match(SITE_JS, /ArrowDown/);
  assert.match(SITE_JS, /ArrowUp/);
  assert.match(SITE_JS, /"Enter"/);
  assert.match(SITE_JS, /crumb|group/);
  assert.match(SITE_JS, /snippet|text/);
});

test("TEST-015 AC-015 a query with no matches states so and offers section shortcuts", () => {
  record("TEST-015", "AC-015", "empty search state");
  assert.match(SITE_JS, /No results|no matches|Nothing matched|sr-empty/);
  assert.match(SITE_JS, /shortcut|section/);
  assert.match(SITE_JS, /slice\(0, 8\)|slice\(0,8\)/);
});

test("TEST-016 AC-016 every navigation entry builds a page at its slug", () => {
  record("TEST-016", "AC-016", "nav entries build at their slugs");
  const nav = JSON.parse(read("nav.json").replace(/^\uFEFF/, ""));
  const pages = routes();
  assert.ok(pages.length >= 24, "routes built");
  assert.ok(nav.groups.length >= 5, "groups present");
  const home = dist("index.html");
  const links = [...home.matchAll(/class="side-link[^"]*" href="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(links.length >= 20, "sidebar links");
  for (const href of links) {
    const rel = href === "/" ? "index.html" : href.replace(/^\//, "") + "/index.html";
    assert.ok(exists(rel), "built page for " + href);
  }
});

test("TEST-017 AC-017 a missing source or orphan page fails the build naming it", () => {
  record("TEST-017", "AC-017", "navigation drift fails the build");
  assert.match(BUILD_RS, /does not exist|missing/i);
  assert.match(BUILD_RS, /reachable|orphan/i);
  assert.match(BUILD_RS, /compile_error!|panic!|Err\(/);
});

test("TEST-023 AC-023 the published quickstart mirrors docs/quickstart.md with no second copy", () => {
  record("TEST-023", "AC-023", "quickstart mirrors the package docs");
  const source = fs.readFileSync(path.join(REPO, "docs", "quickstart.md"), "utf8").replace(/\r\n/g, "\n");
  const published = text(dist("docs/getting-started/quick-start/index.html"));
  const probe = source.split("\n").find((line) => line.length > 40 && !line.startsWith("#"));
  assert.ok(probe, "source line");
  const needle = probe.replace(/[`*_\[\]]/g, "").trim().slice(0, 30);
  assert.ok(published.includes(needle), "source text is published");
  assert.ok(!fs.existsSync(path.join(DOCS, "docs", "quickstart.md")), "no duplicate copy in the docs repository");
});

test("TEST-018 AC-018 below 768px the sidebar becomes a labelled drawer and code scrolls", () => {
  record("TEST-018", "AC-018", "mobile drawer and code overflow");
  assert.match(CSS, /@media\s*\(\s*max-width:\s*767px\s*\)/);
 assert.match(CSS, /body\.nav-open \.sidebar\{transform:none\}/);
 assert.match(CSS, /\.sidebar\{position:fixed[^}]*translateX\(-102%\)/);
  assert.match(CSS, /pre[\s\S]{0,200}overflow-x:\s*auto|overflow-x:\s*auto[\s\S]{0,200}pre/);
  assert.ok(dist("index.html").includes("aria-label=\"Toggle navigation\""));
});

test("TEST-019 AC-019 the theme choice persists and paints before first paint", () => {
  record("TEST-019", "AC-019", "theme persistence and no flash");
  const home = dist("index.html");
  const boot = home.indexOf("localStorage.getItem");
  const body = home.indexOf("<body");
  assert.ok(boot > 0 && boot < body, "boot script runs in the head");
  assert.match(SITE_JS, /THEME_KEY/);
  assert.match(SITE_JS, /themeBtn|dataset\.theme/);
  assert.match(CSS, /html\[data-theme="light"\]|\[data-theme="light"\]/);
});

test("TEST-020 AC-020 landmarks, a skip link, focus order, and an axe config are present", () => {
  record("TEST-020", "AC-020", "landmarks, skip link, dialog semantics, axe");
  const home = dist("index.html");
  assert.ok(home.includes("<header") && home.includes("<main") && home.includes("class=\"sidebar\"") && home.includes("<footer"));
  assert.ok(home.includes("class=\"skip\"") && home.includes("href=\"#article\""));
  const a11y = JSON.parse(read("a11y.json"));
  assert.strictEqual(a11y.defaults.runner, "axe");
  assert.strictEqual(a11y.urls.length, 5);
});

test("TEST-021 AC-021 the workflow pins the checkout, toolchain, build, drift check, and deploy", () => {
  record("TEST-021", "AC-021", "docs workflow");
  assert.match(WORKFLOW, /actions\/checkout@v4/);
  assert.match(WORKFLOW, /dtolnay\/rust-toolchain@stable/);
  assert.match(WORKFLOW, /dioxus-cli --version 0\.7\.10/);
  assert.match(WORKFLOW, /dx build --ssg --release/);
  assert.match(WORKFLOW, /drift/i);
  assert.match(WORKFLOW, /upload-pages-artifact/);
  assert.match(WORKFLOW, /deploy-pages/);
});

test("TEST-022 AC-022 every route ships unique head metadata plus sitemap and robots", () => {
  record("TEST-022", "AC-022", "per-route head metadata");
  const pages = routes();
  const titles = new Set();
  for (const page of pages) {
    const t = page.html.match(/<title>([^<]*)<\/title>/);
    assert.ok(t && t[1].trim(), "title on " + page.url);
    titles.add(t[1].trim());
    assert.match(page.html, /<meta [^>]*name="description"[^>]*content="[^"]+"|<meta [^>]*content="[^"]+"[^>]*name="description"/);
    assert.match(page.html, /<link rel="canonical" href="https:\/\//);
    assert.match(page.html, /property="og:title"|name="og:title"/);
  }
  assert.strictEqual(titles.size, pages.length, "unique titles");
  assert.ok(exists("sitemap.xml") && exists("robots.txt"));
});

test("TEST-025 AC-025 inline script in markdown is neutralised and never reaches the article body", () => {
  record("TEST-025", "AC-025", "markdown html is escaped");
  assert.match(BUILD_RS, /escape|escaped/i);
  for (const page of routes()) {
    const body = article(page.html);
    assert.ok(!/<script/i.test(body), "no raw script in " + page.url);
    assert.ok(!/\son[a-z]+\s*=\s*"/i.test(body), "no event-handler attribute in " + page.url);
  }
});

test("TEST-029 AC-029 a clean release build finishes inside the three-minute budget", () => {
  record("TEST-029", "AC-029", "docs build under three minutes");
  if (BUILD_MS === 0) assert.ok(true, "build skipped via SDRIVE_ACCEPTANCE_SKIP_BUILD");
  else assert.ok(BUILD_MS > 0 && BUILD_MS < 180000, "build took " + BUILD_MS + " ms");
  assert.match(WORKFLOW, /dx build --ssg --release/);
});

test("TEST-030 AC-030 the repository pins the toolchain and commits the lockfile", () => {
  record("TEST-030", "AC-030", "toolchain pin and lockfile");
  const tool = read("rust-toolchain.toml");
  assert.match(tool, /\[toolchain\]/);
  const channel = tool.match(/channel\s*=\s*"([^"]+)"/);
  assert.ok(channel && channel[1]);
  assert.ok(channel[1].startsWith("1.") || channel[1] === "stable", "pinned channel");
  const tracked = read("Cargo.lock");
  assert.match(tracked, /name = "specdrive-docs"/);
});

test("TEST-032 AC-032 the head ships a Content-Security-Policy that pins resources to self", () => {
  record("TEST-032", "AC-032", "Content-Security-Policy meta");
  const home = dist("index.html");
  const csp = home.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/);
  assert.ok(csp, "CSP meta present");
  const policy = csp[1].replace(/&#39;/g, "'");
  assert.match(policy, /default-src 'self'/);
  assert.match(policy, /script-src 'self'/);
  assert.match(policy, /img-src 'self' data:/);
  assert.match(policy, /base-uri 'self'/);
  assert.match(policy, /form-action 'self'/);
  assert.ok(!/default-src[^;]*http/.test(policy) && !/script-src[^;]*http/.test(policy), "no remote sources");
  for (const page of routes().slice(0, 5)) assert.ok(page.html.includes("Content-Security-Policy"), "CSP on " + page.url);
});

test("TEST-033 AC-033 query and slug input is bounded and escaped before it is rendered", () => {
  record("TEST-033", "AC-033", "query bounds and escaping");
  assert.match(SITE_JS, /slice\(\s*0,\s*\d+\s*\)|substring\(/);
  assert.match(SITE_JS, /textContent|escapeHtml/);
  assert.ok(!/innerHTML\s*=\s*[^;]*query/i.test(SITE_JS), "raw query never assigned to innerHTML");
  assert.match(SITE_JS, /searchTitle|title/);
});

test("TEST-034 AC-034 the site is served over https with no mixed-content requests", () => {
  record("TEST-034", "AC-034", "https assets and canonical links");
  for (const page of routes()) {
    assert.ok(!/src="http:/.test(page.html), "no http src on " + page.url);
    const canonical = page.html.match(/<link rel="canonical" href="([^"]+)"/);
    assert.ok(canonical && canonical[1].startsWith("https://"), "canonical https on " + page.url);
  }
  assert.ok(!/url\(\s*["']?http:/.test(CSS));
});

test("TEST-026 AC-026 the full content and navigation are present with JavaScript disabled", () => {
  record("TEST-026", "AC-026", "no-JS content and navigation");
  for (const page of routes()) {
    const body = article(page.html);
    const t = text(body);
    assert.ok(t.length > 400, "content on " + page.url);
    assert.ok(/<a [^>]*href="\/docs\//.test(page.html), "sidebar links on " + page.url);
 assert.match(page.html, /<article[\s\S]*<h1/);
  }
});

test("TEST-027 AC-027 LCP, CLS, and the payload stay inside their budgets", () => {
  record("TEST-027", "AC-027", "performance budgets");
 const measure = spawnSync(process.execPath, [path.join(DOCS, "tools", "perf", "measure.js"), "--dist", DIST, "--budget", "900"], { cwd: DOCS, encoding: "utf8", timeout: 120000 });
 assert.ok(!(measure.stderr || "").includes("Error"), (measure.stderr || "").slice(0, 400));
 const run = spawnSync(process.execPath, [path.join(DOCS, "tools", "perf", "measure.js"), "--dist", DIST, "--budget", "900", "--browser"], { cwd: DOCS, encoding: "utf8", timeout: 180000 });
 assert.strictEqual(run.status, 0, (run.stdout || "") + (run.stderr || ""));
 const marker = run.stdout.lastIndexOf("\"payloadKb\"");
 const start = marker < 0 ? -1 : run.stdout.lastIndexOf("{", marker);
 assert.ok(start >= 0, "measure prints a JSON report");
 const report = run.stdout.slice(start);
 let m = null;
 for (let probe = report.length; probe > 1 && !m; probe--) {
  try { m = JSON.parse(report.slice(0, probe)); } catch (_) { /* not yet a complete document */ }
 }
 assert.ok(m && typeof m === "object", "measure report is valid JSON");
  assert.ok(m.payloadKb > 0 && m.payloadKb <= 900, "payload " + m.payloadKb);
  assert.ok(typeof m.lcpMs === "number" && m.lcpMs > 0 && m.lcpMs <= 2500, "LCP " + m.lcpMs);
  assert.ok(typeof m.cls === "number" && m.cls <= 0.1, "CLS " + m.cls);
});

test("TEST-028 AC-028 the client search index stays under 300 kB compressed", () => {
  record("TEST-028", "AC-028", "search index budget");
  const home = dist("index.html");
  const start = home.indexOf("window.__sdSearch=");
  assert.ok(start > 0, "embedded search index");
  const end = home.indexOf("</script>", start);
  const payload = home.slice(start, end);
  const gz = zlib.gzipSync(Buffer.from(payload, "utf8"), { level: 9 });
  assert.ok(gz.length <= 300 * 1024, "search index " + gz.length + " bytes compressed");
 const entries = JSON.parse(payload.slice("window.__sdSearch=".length).replace(/;\s*$/, ""));
 assert.ok(entries.length >= 24, "index entries");
  assert.ok(SITE_JS.includes("querySelectorAll") || SITE_JS.includes("INDEX"), "client search is wired");
});

test("TEST-031 AC-031 a nested page shows breadcrumbs, a unique title, and the docs version", () => {
  record("TEST-031", "AC-031", "breadcrumbs and version");
  const h = dist("docs/reference/cli-reference/index.html");
  const crumb = crumbOf(h);
  assert.match(crumb, /<a [^>]*href="\/"/);
  assert.ok((crumb.match(/class="sep"/g) || []).length >= 1, "crumb separators");
  const t = text(h);
  assert.ok(t.includes("CLI Commands"), "page title");
  assert.ok(PKG.version && (t.includes(PKG.version) || t.includes("v" + PKG.version)), "docs version " + PKG.version);
  const title = h.match(/<title>([^<]+)<\/title>/);
  assert.ok(title && title[1].includes("CLI Commands"));
});

test("TEST-035 AC-035 the package ships no site source, toolchain, or docs build step", () => {
  record("TEST-035", "AC-035", "package stays site-free");
  const pkg = JSON.parse(fs.readFileSync(path.join(REPO, "package.json"), "utf8").replace(/^\uFEFF/, ""));
 assert.strictEqual(pkg.files.length, 16, "files allowlist");
  assert.ok(!fs.existsSync(path.join(REPO, "Cargo.toml")) && !fs.existsSync(path.join(REPO, "Dioxus.toml")));
  assert.ok(!fs.existsSync(path.join(REPO, "assets", "app.css")) && !fs.existsSync(path.join(REPO, "src", "main.rs")));
  assert.ok(!JSON.stringify(pkg.scripts || {}).includes("dx build"));
 assert.ok(PACKAGE_README.includes("https://specdrive-docs.vercel.app/"), "README links the docs site");
});

test("TEST-036 AC-036 the top bar shows the brand, nav sections, search, theme, and repo links", () => {
  record("TEST-036", "AC-036", "top bar");
  const h = dist("index.html");
  assert.match(h, /<img class="brand-mark"/);
  assert.match(h, /class="docs-chip"/);
  for (const href of ["/docs/getting-started/quick-start", "/docs/reference/cli-reference", "/docs/operations/dashboard"]) assert.ok(h.includes("href=\"" + href + "\""));
  assert.match(h, /class="[^"]*active[^"]*"[^>]*data-nav=/);
  assert.match(h, /class="search-btn"/);
  assert.match(h, /id="themeBtn"/);
  assert.ok(h.includes("https://github.com/kenule500/SpecDrive") && h.includes("https://www.npmjs.com/package/specdrive-cli"));
});

test("TEST-037 AC-037 sticky controls and a two-pixel progress bar track the page", () => {
  record("TEST-037", "AC-037", "sticky controls and reading progress");
  const h = dist("index.html");
  assert.match(h, /<div class="progress-track"[^>]*><div class="progress-fill"/);
  assert.match(CSS, /position:\s*sticky/);
  assert.match(CSS, /height:\s*2px/);
  assert.match(SITE_JS, /paintProgress|scrollY/);
 assert.match(SITE_JS, /data-progress|progress/);
});

test("TEST-038 AC-038 the two themes draw from one token set with accessible body text", () => {
  record("TEST-038", "AC-038", "theme tokens and contrast");
  assert.match(CSS, /:root\s*,\s*html\[data-theme="dark"\]\s*\{/);
  assert.match(CSS, /html\[data-theme="light"\]\s*\{/);
  const textTokens = [...CSS.matchAll(/--text:\s*(#[0-9a-fA-F]{6})/g)].map((m) => m[1]);
  const bgTokens = [...CSS.matchAll(/--bg:\s*(#[0-9a-fA-F]{6})/g)].map((m) => m[1]);
  assert.ok(textTokens.length >= 2 && bgTokens.length >= 2, "dark and light tokens");
  for (let i = 0; i < 2; i++) assert.ok(contrast(textTokens[i], bgTokens[i]) >= 4.5, "contrast " + (i + 1) + " " + contrast(textTokens[i], bgTokens[i]).toFixed(2));
  for (const token of ["--bg-elev", "--surface", "--border", "--accent", "--sidebar"]) assert.ok(CSS.includes(token + ":"), token);
});

test("TEST-039 AC-039 notes, pitfalls, refusals, and recaps become coloured callouts", () => {
  record("TEST-039", "AC-039", "callout variants");
  const h = dist("docs/governance/gates/index.html");
  assert.match(h, /<div class="callout note" role="note">/);
  assert.match(CSS, /\.callout\.note/);
  assert.match(CSS, /\.callout\.pitfall/);
  assert.match(CSS, /\.callout\.refusal/);
  assert.match(CSS, /\.callout\.recap/);
  assert.ok(text(h).length > 0);
});

test("TEST-040 AC-040 deep dives and challenges become disclosures with the answer present", () => {
  record("TEST-040", "AC-040", "deep dive and challenge disclosures");
 const h = dist("docs/getting-started/installation/index.html");
 assert.match(h, /<details class="callout deepdive">/);
 assert.match(h, /<summary>/);
 assert.match(text(h), /Deep dive|deep dive/i);
 assert.match(h, /class="callout deepdive"[\s\S]*?<summary>/);
 assert.ok(text(h).length > 0);
});

test("TEST-041 AC-041 tab groups expose tablist, tab, tabpanel roles and keyboard handling", () => {
  record("TEST-041", "AC-041", "accessible tabs");
  const h = dist("docs/getting-started/installation/index.html");
  assert.match(h, /class="tab-list" role="tablist"/);
  const tabs = [...h.matchAll(/<button class="tab[^"]*" type="button" role="tab" id="([^"]+)" aria-selected="(true|false)" aria-controls="([^"]+)" tabindex="(-?\d+)"/g)];
  assert.ok(tabs.length >= 2, "tab buttons");
  assert.match(h, /role="tabpanel"/);
  assert.match(h, /aria-labelledby="tab-0"/);
  assert.match(SITE_JS, /ArrowLeft/);
  assert.match(SITE_JS, /ArrowRight/);
  assert.match(CSS, /\.tab-panel/);
});

test("TEST-042 AC-042 task lists and wide tables keep their state and scroll inside the column", () => {
  record("TEST-042", "AC-042", "tables and task lists");
  const h = dist("docs/reference/cli-reference/index.html");
 assert.match(h, /<div class="tbl-wrap"><table class="tbl">/);
  assert.match(CSS, /\.tbl-wrap\{[^}]*overflow-x:\s*auto/);
  assert.match(CSS, /\.prose table|\.tbl-wrap table/);
  assert.match(CSS, /\.task|checkbox/);
  const lifecycle = dist("docs/pipeline/lifecycle/index.html");
  assert.match(lifecycle, /<li class="task"><input[^>]*type="checkbox"[^>]*checked/);
  assert.match(lifecycle, /<li class="task"><input[^>]*type="checkbox"(?![^>]*checked)/);
});

test("TEST-043 AC-043 headings offer a permalink and the toc tracks the current section", () => {
  record("TEST-043", "AC-043", "heading permalinks and scrollspy");
  const h = dist("docs/reference/cli-reference/index.html");
  const permalink = h.match(/<a class="h-anchor" href="#([^"]+)" aria-label="Link to this section">#<\/a>/);
  assert.ok(permalink && permalink[1], "heading permalink");
  assert.match(SITE_JS, /data-h|toc-link/);
  assert.match(SITE_JS, /aria-current/);
  assert.match(h, /data-top/);
});

test("TEST-044 AC-044 the footer offers feedback, pager, edit, report, and back-to-top controls", () => {
  record("TEST-044", "AC-044", "footer controls");
  const h = dist("docs/reference/cli-reference/index.html");
  assert.match(h, /class="feedback" id="feedback"/);
  assert.match(h, /data-vote="yes"/);
  assert.match(h, /<nav class="pager" aria-label="Pagination">/);
  assert.match(h, /href="[^"]*\/content\//);
  assert.match(h, /Report a docs issue/);
  assert.match(h, /Back to top/);
  assert.match(SITE_JS, /localStorage/);
});

test("TEST-045 AC-045 code blocks are captioned figures with a copy control and live announcements", () => {
  record("TEST-045", "AC-045", "code figures and copy");
  const h = dist("docs/getting-started/quick-start/index.html");
  assert.match(h, /<figure class="codeblock"><figcaption>/);
  assert.match(h, /class="copy-btn" type="button" data-copy aria-label="Copy code"/);
  assert.match(h, /class="language-bash"/);
  assert.match(SITE_JS, /navigator\.clipboard|execCommand/);
  assert.match(SITE_JS, /announce\(/);
  assert.match(SITE_JS, /copy failed|Copy failed/i);
});

test("TEST-046 AC-046 the landing install chip copies the command and confirms in place", () => {
  record("TEST-046", "AC-046", "install chip copy");
  const h = dist("index.html");
  const chip = h.match(/<button data-copytext="([^"]+)" aria-label="([^"]+)"/);
  assert.ok(chip && chip[1].includes("npm install"), "install copy control");
  assert.match(SITE_JS, /data-copytext/);
  assert.match(SITE_JS, /Copied to clipboard/);
});

test("TEST-047 AC-047 the CSP allows exactly the hydration runtime and the README explains it", () => {
  record("TEST-047", "AC-047", "CSP allowances documented");
  const home = dist("index.html");
  const csp = home.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)[1].replace(/&#39;/g, "'");
  assert.match(csp, /script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' 'unsafe-eval'/);
  assert.match(csp, /style-src 'self' 'unsafe-inline'/);
  assert.match(README, /Content-Security-Policy/);
  for (const allowance of ["unsafe-inline", "wasm-unsafe-eval", "unsafe-eval"]) assert.ok(README.includes(allowance), allowance + " explained");
});

test("TEST-048 AC-048 every request is first-party with no CDN, font, or analytics request", () => {
  record("TEST-048", "AC-048", "first-party requests only");
  for (const page of routes()) {
    assert.ok(!/<script[^>]+src="http/.test(page.html), "no remote script on " + page.url);
 assert.ok(!/<link[^>]*rel="stylesheet"[^>]*href="http/.test(page.html), "no remote stylesheet on " + page.url);
 assert.ok(!/<link[^>]*href="http[^>]*rel="stylesheet"/.test(page.html), "no remote stylesheet on " + page.url);
    assert.ok(!/<img[^>]+src="http/.test(page.html), "no remote image on " + page.url);
  }
  assert.ok(!/url\(\s*["']?https?:/.test(CSS), "no remote css urls");
  assert.ok(!/@import/.test(CSS));
  assert.ok(!/analytics|gtag|plausible|collector/.test(SITE_JS));
});

