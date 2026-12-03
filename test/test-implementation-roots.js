// Implementation-roots test: a plan may name code outside the package, and a name
// may resolve to a real file or a real folder.
//
// node --test test/test-implementation-roots.js
//
// The docs site lives in ../SpecDrive-docs and CON-107 keeps it out of the npm
// package, so `sdrive verify` rooted at the project could not see it. Its plan named
// build.rs, nav.json, README.md, and the content/ folder - all of which the scanner
// reported missing without ever reading the folder. These tests pin the behaviour a
// user relies on: a declared root is scanned, a bad root fails the run instead of
// being skipped, a folder component asserts its inventory, and a plan with no roots
// resolves exactly as it did before.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const { createProject, runCli, cleanup, readJson, writeJson } = require("./helpers/sandbox");

const FEATURE = "docs-site";
const VERSION = "v1";

function writeFile(root, name, text = "") {
  const file = path.join(root, ...name.split("/"));

  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

// A repository and a sibling docs checkout, shaped like the two real projects: the
// repository owns governance and conventional source, the sibling owns the site.
function buildProject({ roots, components }) {
  const parent = createProject("sdrive-roots-e2e-");
  const repo = path.join(parent, "repo");
  const docs = path.join(parent, "docs");

  fs.mkdirSync(repo);
  fs.mkdirSync(docs);

  const init = runCli(["init", "--tools", "none", "--no-dashboard"], { cwd: repo });

  assert.strictEqual(init.status, 0, init.stderr);

  writeFile(repo, "src/index.js", "module.exports = {};\n");

  const govDir = path.join(repo, ".sdrive", "governance", FEATURE, VERSION);

  fs.mkdirSync(govDir, { recursive: true });

  const architecture = {
    components: components.map((name) => ({ name, action: "create" }))
  };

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

function verify(repo) {
  const result = runCli(["verify", FEATURE, VERSION], { cwd: repo });

  return {
    status: result.status,
    // The CLI pads labels to a fixed column; collapse the padding so the
    // assertions talk about words, not spacing.
    output: `${result.stdout || ""}${result.stderr || ""}`.replace(/ {2,}/g, " ")
  };
}

test("a declared root is scanned, and its root-level files resolve", () => {
  const { parent, repo, docs, govDir } = buildProject({
    roots: ["../docs"],
    components: [
      "src/index.js",
      "build.rs",
      "nav.json",
      "README.md",
      "content/{index,faq}.md",
      "content"
    ]
  });

  try {
    writeFile(docs, "build.rs", "fn main() {}\n");
    writeFile(docs, "nav.json", "[]\n");
    writeFile(docs, "README.md", "# Docs\n");
    writeFile(docs, "content/index.md", "# Home\n");
    writeFile(docs, "content/faq.md", "# FAQ\n");

    const { status, output } = verify(repo);

    assert.strictEqual(status, 0, output);
    assert.match(output, /Scanning roots: src \+ \.\.\/docs \(full\)/);
    assert.match(output, /Status:\s+PASS/);
    assert.match(output, /Matched: 6/);
    assert.match(output, /Missing: 0/);

    const report = readJson(path.join(govDir, "verification.json"));

    assert.deepStrictEqual(report.roots.declared, ["../docs"]);
    assert.deepStrictEqual(report.roots.conventional, ["src"]);
    assert.deepStrictEqual(
      report.items.matched.map((item) => item.name),
      ["src/index.js", "build.rs", "nav.json", "README.md", "content/{index,faq}.md", "content"]
    );
  } finally {
    cleanup(parent);
  }
});

test("a declared root that cannot be read fails the run instead of being skipped", () => {
  const { parent, repo, govDir } = buildProject({
    roots: ["../absent"],
    components: ["src/index.js"]
  });

  try {
    const { status, output } = verify(repo);

    assert.strictEqual(status, 7, output);
    assert.match(output, /\[root\] \.\.\/absent - does not exist/);
    assert.match(output, /Status:\s+FAIL/);

    const report = readJson(path.join(govDir, "verification.json"));

    assert.deepStrictEqual(report.roots.declared, []);
    assert.strictEqual(report.status, "fail");
    assert.deepStrictEqual(report.items.missing[0], {
      type: "root",
      name: "../absent",
      reason: "does not exist"
    });
  } finally {
    cleanup(parent);
  }
});

test("a plan with no declared roots scans exactly as it did before", () => {
  const { parent, repo, govDir } = buildProject({
    roots: null,
    components: ["src/index.js"]
  });

  try {
    const { status, output } = verify(repo);

    assert.strictEqual(status, 0, output);
    assert.match(output, /Scanning roots: src\n/);
    assert.doesNotMatch(output, /\(full\)/);

    const report = readJson(path.join(govDir, "verification.json"));

    assert.deepStrictEqual(report.roots, { conventional: ["src"], declared: [] });
    assert.strictEqual(report.summary.matched, 1);
    assert.strictEqual(report.summary.missing, 0);
    assert.strictEqual(report.status, "pass");
  } finally {
    cleanup(parent);
  }
});

test("a folder claim in a declared root does not own a same-named folder in the project root", () => {
  const { parent, repo, docs, govDir } = buildProject({
    roots: ["../docs"],
    components: ["src/main.rs", "content", "content/{index}.md"]
  });

  try {
    // The project root's src/index.js is not in the plan. The declared root's
    // src/main.rs is, and both live in a folder called "src": the folder claim
    // belongs to ../docs, so src/index.js must not be reported as extra work.
    writeFile(docs, "src/main.rs", "fn main() {}\n");
    writeFile(docs, "content/index.md", "# Home\n");

    const { status, output } = verify(repo);

    assert.strictEqual(status, 0, output);
    assert.match(output, /Status:\s+PASS/);
    assert.match(output, /Matched: 3/);
    assert.match(output, /Missing: 0/);
    assert.match(output, /Extra:\s+0/);

    const report = readJson(path.join(govDir, "verification.json"));

    assert.strictEqual(report.status, "pass");
    assert.deepStrictEqual(report.items.extra, []);
  } finally {
    cleanup(parent);
  }
});

test("a folder component fails when a file beneath it is undeclared", () => {
  const { parent, repo, docs, govDir } = buildProject({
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

    const report = readJson(path.join(govDir, "verification.json"));
    const missing = report.items.missing.find((item) => item.name === "content");

    assert.ok(missing);
    assert.strictEqual(missing.reason, "undeclared files in content/: content/legal.md");
  } finally {
    cleanup(parent);
  }
});
