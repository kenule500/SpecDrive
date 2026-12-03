// Implementation roots: where the verifier looks, and what a plan name may mean.
//
// node --test test/unit/verify-roots.test.js
//
// The scanner used to know one answer: sixteen conventional folders under the
// project root, with every name resolved relative to that root. That is why a docs
// site living in ../SpecDrive-docs was reported missing without the folder ever
// being read, and why a plan naming build.rs, nav.json, or README.md could never
// match anything. These tests pin the rules that replace that answer: a declared
// root is resolved or reported (never silently skipped), and a name is allowed to
// resolve to an existing file or an existing folder.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const {
  CANDIDATE_ROOTS,
  CODE_EXTENSIONS,
  IGNORED_DIRS,
  IGNORED_FILES,
  normalizeName,
  resolveDeclaredRoots,
  walkRoot,
  resolveExistingPath,
  directoryFullyDeclared
} = require("../../scripts/lib/verify-roots");

function scratch() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "sdrive-roots-"));
}

function write(file, text = "") {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

function posix(file) {
  return file.replace(/\\/g, "/");
}

function cleanup(root) {
  fs.rmSync(root, { recursive: true, force: true });
}

test("a declared root resolves to the sibling checkout it names", () => {
  const root = scratch();

  try {
    const repo = path.join(root, "repo");
    const docs = path.join(root, "docs");

    fs.mkdirSync(repo);
    fs.mkdirSync(docs);

    const { roots, errors } = resolveDeclaredRoots(repo, ["../docs"]);

    assert.deepStrictEqual(errors, []);
    assert.strictEqual(roots.length, 1);
    assert.strictEqual(roots[0].declared, "../docs");
    assert.strictEqual(roots[0].name, "../docs");
    assert.strictEqual(roots[0].abs, docs);
  } finally {
    cleanup(root);
  }
});

test("a root that does not exist is an error with a reason, never a skip", () => {
  const root = scratch();

  try {
    const { roots, errors } = resolveDeclaredRoots(root, ["../absent"]);

    assert.deepStrictEqual(roots, []);
    assert.deepStrictEqual(errors, [{ declared: "../absent", reason: "does not exist" }]);
  } finally {
    cleanup(root);
  }
});

test("a root may not be absolute and may not be a file", () => {
  const root = scratch();

  try {
    write(path.join(root, "README.md"), "# docs\n");

    const absolute = resolveDeclaredRoots(root, [path.join(root, "nested")]);
    const file = resolveDeclaredRoots(root, ["README.md"]);
    const empty = resolveDeclaredRoots(root, [""]);

    assert.strictEqual(absolute.errors[0].reason, "absolute path");
    assert.strictEqual(file.errors[0].reason, "not a directory");
    assert.strictEqual(empty.errors[0].reason, "empty path");
  } finally {
    cleanup(root);
  }
});

test("the project root is dropped and duplicates appear once", () => {
  const root = scratch();

  try {
    fs.mkdirSync(path.join(root, "docs"));

    const { roots, errors } = resolveDeclaredRoots(root, [".", "docs", "./docs/"]);

    assert.deepStrictEqual(errors, []);
    assert.strictEqual(roots.length, 1);
    assert.strictEqual(roots[0].name, "docs");
  } finally {
    cleanup(root);
  }
});

test("a root nested inside an accepted root is not walked twice", () => {
  const root = scratch();

  try {
    fs.mkdirSync(path.join(root, "docs", "content"), { recursive: true });

    const { roots } = resolveDeclaredRoots(root, ["docs", "docs/content"]);

    assert.deepStrictEqual(roots.map((entry) => entry.name), ["docs"]);
  } finally {
    cleanup(root);
  }
});

test("walkRoot keeps code and docs, and skips ignored folders and files", () => {
  const root = scratch();

  try {
    const base = path.join(root, "site");

    write(path.join(base, "src", "main.rs"));
    write(path.join(base, "src", "app.css"));
    write(path.join(base, "README.md"), "# site\n");
    write(path.join(base, "package.json"), "{}");
    write(path.join(base, "notes.txt"), "not code\n");
    write(path.join(base, "node_modules", "dep", "index.js"));
    write(path.join(base, "dist", "debug", "artifact.js"));

    const files = walkRoot(base).map((file) => posix(path.relative(base, file))).sort();

    assert.deepStrictEqual(files, ["README.md", "src/app.css", "src/main.rs"]);
    assert.ok(IGNORED_DIRS.has("node_modules"));
    assert.ok(IGNORED_FILES.has("package.json"));
    assert.ok(CODE_EXTENSIONS.includes(".md"));
    assert.strictEqual(CANDIDATE_ROOTS.length, 17);
  } finally {
    cleanup(root);
  }
});

test("a root-level file resolves in the project root before a declared root", () => {
  const root = scratch();

  try {
    const repo = path.join(root, "repo");
    const docs = path.join(root, "docs");

    write(path.join(repo, "build.rs"), "fn main() {}\n");
    write(path.join(docs, "build.rs"), "fn main() {}\n");
    write(path.join(docs, "nav.json"), "[]\n");

    const bases = [{ abs: repo }, { abs: docs }];
    const build = resolveExistingPath(bases, "build.rs");
    const nav = resolveExistingPath(bases, "nav.json");

    assert.strictEqual(build.kind, "file");
    assert.strictEqual(build.base, path.resolve(repo));
    assert.strictEqual(nav.base, path.resolve(docs));
    assert.strictEqual(nav.name, "nav.json");
  } finally {
    cleanup(root);
  }
});

test("a name that resolves to nothing stays null, so the rename fallback still runs", () => {
  const root = scratch();

  try {
    const bases = [{ abs: root }];

    assert.strictEqual(resolveExistingPath(bases, "nowhere.js"), null);
    assert.strictEqual(resolveExistingPath(bases, ""), null);
  } finally {
    cleanup(root);
  }
});

test("a folder component is declared only when its inventory is declared", () => {
  const root = scratch();

  try {
    const docs = path.join(root, "docs");
    const entries = [
      { name: "content/index.md", base: docs },
      { name: "content/faq.md", base: docs },
      { name: "src/main.rs", base: docs }
    ];
    const declaredNames = new Set(["content/{index,faq}.md", "content/index.md", "content/faq.md", "src/main.rs"]);

    assert.deepStrictEqual(
      directoryFullyDeclared({ base: docs, name: "content", entries, declaredNames }),
      { declared: true, offenders: [] }
    );

    const partial = directoryFullyDeclared({
      base: docs,
      name: "content",
      entries: [...entries, { name: "content/legal.md", base: docs }],
      declaredNames
    });

    assert.strictEqual(partial.declared, false);
    assert.deepStrictEqual(partial.offenders, ["content/legal.md"]);
  } finally {
    cleanup(root);
  }
});

test("a folder in another base is not evidence about this one", () => {
  const root = scratch();

  try {
    const docs = path.join(root, "docs");
    const repo = path.join(root, "repo");

    const verdict = directoryFullyDeclared({
      base: docs,
      name: "content",
      entries: [{ name: "content/index.md", base: repo }],
      declaredNames: new Set()
    });

    assert.deepStrictEqual(verdict, { declared: true, offenders: [] });
  } finally {
    cleanup(root);
  }
});

test("names are normalised to slash-separated relative paths", () => {
  assert.strictEqual(normalizeName("./src//main.rs/"), "src/main.rs");
  assert.strictEqual(normalizeName("..\\SpecDrive-docs"), "../SpecDrive-docs");
  assert.strictEqual(normalizeName("   "), "");
  assert.strictEqual(normalizeName(null), "");
});
