// Acceptance suite for implementation-roots: one test per acceptance criterion.
//
// node --test test/test-implementation-roots-acceptance.js
//
// The suite prints a TEST-### line per criterion so `sdrive test` records the ids
// that traceability.json links to, and so a review can read a passing test for every
// criterion instead of trusting a prose summary.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const { createProject, runCli, cleanup, readJson, writeJson } = require("./helpers/sandbox");

const FEATURE = "docs-site";
const VERSION = "v1";
const REPO = path.resolve(__dirname, "..");

function writeFile(root, name, text = "") {
  const file = path.join(root, ...name.split("/"));

  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

function verify(repo) {
  const result = runCli(["verify", FEATURE, VERSION], { cwd: repo });

  return {
    status: result.status,
    output: `${result.stdout || ""}${result.stderr || ""}`.replace(/ {2,}/g, " ")
  };
}

function buildProject({ roots, components, extraFiles = {} }) {
  const parent = createProject("sdrive-roots-acceptance-");
  const repo = path.join(parent, "repo");
  const docs = path.join(parent, "docs");

  fs.mkdirSync(repo);
  fs.mkdirSync(docs);

  const init = runCli(["init", "--tools", "none", "--no-dashboard"], { cwd: repo });

  assert.strictEqual(init.status, 0, init.stderr);

  writeFile(repo, "src/index.js", "module.exports = {};\n");

  for (const [name, text] of Object.entries(extraFiles)) writeFile(repo, name, text);

  const govDir = path.join(repo, ".sdrive", "governance", FEATURE, VERSION);

  fs.mkdirSync(govDir, { recursive: true });

  const architecture = { components: components.map((name) => ({ name, action: "create" })) };

  if (roots) architecture.implementationRoots = roots;

  writeJson(path.join(govDir, "plan.json"), {
    feature: FEATURE,
    version: 1,
    architecture,
    apiContracts: [],
    dataModel: { entities: [] }
  });

  return { parent, repo, docs, govDir };
}

function record(id, text) {
  console.log(`${id} ${text}`);
}

test("TEST-001 a declared root resolves a component to the file it names", () => {
  record("TEST-001", "AC-001 a declared root is scanned and its root-level files resolve");
  const { parent, repo, docs, govDir } = buildProject({
    roots: ["../docs"],
    components: ["src/main.rs", "build.rs"]
  });

  try {
    writeFile(docs, "src/main.rs", "fn main() {}\n");
    writeFile(docs, "build.rs", "fn main() {}\n");

    const { status, output } = verify(repo);

    assert.strictEqual(status, 0, output);
    assert.match(output, /Status:\s+PASS/);

    const report = readJson(path.join(govDir, "verification.json"));

    assert.deepStrictEqual(report.items.matched.map((item) => item.name), ["src/main.rs", "build.rs"]);
    assert.deepStrictEqual(report.roots.declared, ["../docs"]);
  } finally {
    cleanup(parent);
  }
});

test("TEST-002 the scan line names every root and the matched count includes declared files", () => {
  record("TEST-002", "AC-002 the scan line names conventional and declared roots");
  const { parent, repo, docs, govDir } = buildProject({
    roots: ["../docs"],
    components: ["src/index.js", "src/main.rs"]
  });

  try {
    writeFile(docs, "src/main.rs", "fn main() {}\n");

    const { status, output } = verify(repo);

    assert.strictEqual(status, 0, output);
    assert.match(output, /Scanning roots: src \+ \.\.\/docs \(full\)/);
    assert.match(output, /Matched: 2/);

    const report = readJson(path.join(govDir, "verification.json"));

    assert.strictEqual(report.summary.matched, 2);
  } finally {
    cleanup(parent);
  }
});

test("TEST-003 a missing root fails the run with the drift code", () => {
  record("TEST-003", "AC-003 a root that does not exist fails verification");
  const { parent, repo, govDir } = buildProject({ roots: ["../absent"], components: ["src/index.js"] });

  try {
    const { status, output } = verify(repo);

    assert.strictEqual(status, 7, output);
    assert.match(output, /\[root\] \.\.\/absent - does not exist/);
    assert.match(output, /Status:\s+FAIL/);

    const report = readJson(path.join(govDir, "verification.json"));

    assert.strictEqual(report.status, "fail");
    assert.deepStrictEqual(report.items.missing[0], { type: "root", name: "../absent", reason: "does not exist" });
  } finally {
    cleanup(parent);
  }
});

test("TEST-004 ignored folders inside a declared root are never extra work", () => {
  record("TEST-004", "AC-004 node_modules inside a declared root is not scanned");
  const { parent, repo, docs, govDir } = buildProject({ roots: ["../docs"], components: ["src/main.rs"] });

  try {
    writeFile(docs, "src/main.rs", "fn main() {}\n");
    writeFile(docs, "node_modules/pkg/index.js", "module.exports = {};\n");

    const { status, output } = verify(repo);

    assert.strictEqual(status, 0, output);

    const report = readJson(path.join(govDir, "verification.json"));

    assert.deepStrictEqual(report.items.extra, []);
    assert.ok(!report.items.matched.some((item) => item.name.includes("node_modules")));
  } finally {
    cleanup(parent);
  }
});

test("TEST-005 a repository file outside the conventional folders resolves", () => {
  record("TEST-005", "AC-005 build.rs, nav.json, README.md, and CI workflows resolve");
  const { parent, repo, govDir } = buildProject({
    roots: null,
    components: ["build.rs", "nav.json", "README.md", ".github/workflows/pages.yml"],
    extraFiles: {
      "build.rs": "fn main() {}\n",
      "nav.json": "{}\n",
      "README.md": "# Docs\n",
      ".github/workflows/pages.yml": "name: pages\n"
    }
  });

  try {
    const { status, output } = verify(repo);

    assert.strictEqual(status, 0, output);
    assert.match(output, /Missing: 0/);

    const report = readJson(path.join(govDir, "verification.json"));

    assert.strictEqual(report.status, "pass");
  } finally {
    cleanup(parent);
  }
});

test("TEST-006 a component that exists nowhere stays missing", () => {
  record("TEST-006", "AC-006 an absent component stays missing and fails the run");
  const { parent, repo, govDir } = buildProject({ roots: ["../docs"], components: ["src/ghost.rs"] });

  try {
    const { status, output } = verify(repo);

    assert.strictEqual(status, 7, output);
    assert.match(output, /Status:\s+FAIL/);

    const report = readJson(path.join(govDir, "verification.json"));

    assert.strictEqual(report.status, "fail");
    assert.ok(report.items.missing.some((item) => item.name === "src/ghost.rs"));
    assert.match(output, /Missing: 1/);
  } finally {
    cleanup(parent);
  }
});

test("TEST-007 a folder component matches when every scanned file is declared", () => {
  record("TEST-007", "AC-007 a fully declared folder is matched");
  const { parent, repo, docs } = buildProject({
    roots: ["../docs"],
    components: ["content/{index,faq}.md", "content"]
  });

  try {
    writeFile(docs, "content/index.md", "# Home\n");
    writeFile(docs, "content/faq.md", "# FAQ\n");

    const { status, output } = verify(repo);

    assert.strictEqual(status, 0, output);
    assert.match(output, /Status:\s+PASS/);
  } finally {
    cleanup(parent);
  }
});

test("TEST-008 a folder component fails when a file beneath it is undeclared", () => {
  record("TEST-008", "AC-008 an undeclared file beneath a folder fails the claim");
  const { parent, repo, docs } = buildProject({
    roots: ["../docs"],
    components: ["content/{index,faq}.md", "content"]
  });

  try {
    writeFile(docs, "content/index.md", "# Home\n");
    writeFile(docs, "content/faq.md", "# FAQ\n");
    writeFile(docs, "content/legal.md", "# Legal\n");

    const { status, output } = verify(repo);

    assert.strictEqual(status, 7, output);
    assert.match(output, /undeclared files in content\/: content\/legal\.md/);
  } finally {
    cleanup(parent);
  }
});

test("TEST-009 a plan without roots scans exactly as before", () => {
  record("TEST-009", "AC-009 no declared roots keeps the conventional behaviour");
  const { parent, repo, govDir } = buildProject({ roots: null, components: ["src/index.js"] });

  try {
    const { status, output } = verify(repo);

    assert.strictEqual(status, 0, output);
    assert.match(output, /Scanning roots: src\n/);
    assert.doesNotMatch(output, /\(full\)/);

    const report = readJson(path.join(govDir, "verification.json"));

    assert.deepStrictEqual(report.roots, { conventional: ["src"], declared: [] });
    assert.strictEqual(report.status, "pass");
  } finally {
    cleanup(parent);
  }
});

test("TEST-010 a declared root that does not match the plan reports the components missing", () => {
  record("TEST-010", "AC-010 a declared root is not proof that a component exists");
  const { parent, repo, docs, govDir } = buildProject({ roots: ["../docs"], components: ["src/main.rs"] });

  try {
    writeFile(docs, "src/other.rs", "fn main() {}\n");

    const { status, output } = verify(repo);

    assert.strictEqual(status, 7, output);
    assert.match(output, /Status:\s+FAIL/);

    const report = readJson(path.join(govDir, "verification.json"));

    assert.ok(report.items.missing.some((item) => item.name === "src/main.rs"));
  } finally {
    cleanup(parent);
  }
});

test("TEST-011 the report keeps five counters and records declared roots", () => {
  record("TEST-011", "AC-011 summary counters survive and roots are additive");
  const { parent, repo, docs, govDir } = buildProject({ roots: ["../docs"], components: ["src/main.rs"] });

  try {
    writeFile(docs, "src/main.rs", "fn main() {}\n");

    verify(repo);

    const report = readJson(path.join(govDir, "verification.json"));
    const summary = report.summary || {};

    for (const key of ["matched", "missing", "renamed", "extra", "withdrawn"]) {
      assert.strictEqual(typeof summary[key], "number", `summary.${key}`);
    }

    assert.deepStrictEqual(report.roots.declared, ["../docs"]);
  } finally {
    cleanup(parent);
  }
});

test("TEST-012 validate rejects empty and absolute roots", () => {
  record("TEST-012", "AC-012 validate fails on an empty or absolute root");
  const { parent, repo, govDir } = buildProject({ roots: [""], components: ["src/index.js"] });

  try {
    const empty = runCli(["validate"], { cwd: repo });

    assert.notStrictEqual(empty.status, 0, "an empty root must not validate");
    assert.match(`${empty.stdout || ""}${empty.stderr || ""}`, /implementationRoots/);

    const planPath = path.join(govDir, "plan.json");
    const plan = JSON.parse(fs.readFileSync(planPath, "utf8"));

    plan.architecture.implementationRoots = [path.join(repo, "docs")];
    fs.writeFileSync(planPath, JSON.stringify(plan, null, 1));

    const absolute = runCli(["validate"], { cwd: repo });

    assert.notStrictEqual(absolute.status, 0, "an absolute root must not validate");
    assert.match(`${absolute.stdout || ""}${absolute.stderr || ""}`, /implementationRoots/);
  } finally {
    cleanup(parent);
  }
});

test("TEST-013 the documentation check passes and describes the field and rules", () => {
  record("TEST-013", "AC-013 docs:check passes and the verify page documents roots");
  const result = execFileSync(process.execPath, ["scripts/check-docs.js"], { cwd: REPO, encoding: "utf8" });

  assert.ok(typeof result === "string");

  const page = fs.readFileSync(path.join(REPO, "docs", "commands.md"), "utf8");

  assert.match(page, /implementationRoots/);
  assert.match(page, /exists in the project root or in a declared/);
  assert.match(page, /asserts its inventory/);
});

test("TEST-014 verification leaves declared files untouched", () => {
  record("TEST-014", "AC-014 declared files keep their content and modification time");
  const { parent, repo, docs } = buildProject({ roots: ["../docs"], components: ["src/main.rs"] });

  try {
    writeFile(docs, "src/main.rs", "fn main() {}\n");

    const file = path.join(docs, "src", "main.rs");
    const before = fs.statSync(file);
    const stamp = new Date(before.mtimeMs - 60000);

    fs.utimesSync(file, stamp, stamp);

    const pinned = fs.statSync(file);

    verify(repo);

    const after = fs.statSync(file);

    assert.strictEqual(fs.readFileSync(file, "utf8"), "fn main() {}\n");
    assert.strictEqual(after.mtimeMs, pinned.mtimeMs);
  } finally {
    cleanup(parent);
  }
});

test("TEST-015 the project root is walked once when declared twice", () => {
  record("TEST-015", "AC-015 \. and ./ collapse and the root is walked conventionally");
  const { parent, repo, govDir } = buildProject({ roots: [".", "./"], components: ["src/index.js"] });

  try {
    const { status, output } = verify(repo);

    assert.strictEqual(status, 0, output);

    const report = readJson(path.join(govDir, "verification.json"));

    assert.deepStrictEqual(report.roots.conventional, ["src"]);
    assert.ok(report.summary.matched === 1);
  } finally {
    cleanup(parent);
  }
});

test("TEST-016 files in a declared root are not extra without a folder claim", () => {
  record("TEST-016", "AC-016 a name under a declared root is not extra on its own");
  const { parent, repo, docs, govDir } = buildProject({
    roots: ["../docs"],
    components: ["content/index.md"]
  });

  try {
    writeFile(docs, "content/index.md", "# Home\n");
    writeFile(docs, "notes.md", "# Notes\n");

    const { status, output } = verify(repo);

    assert.strictEqual(status, 0, output);

    const report = readJson(path.join(govDir, "verification.json"));

    assert.deepStrictEqual(report.items.extra, []);
  } finally {
    cleanup(parent);
  }
});
