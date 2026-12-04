# Technical Plan: Verify Implementation Roots

## §1 Approach

Verification is a three-stage pass in `scripts/verify.js`: scan the tree into candidate components, diff the plan's items against those candidates, and write `verification.json`. The scan is the only stage that knows where code lives, and today it knows exactly one answer - sixteen conventional folders under `process.cwd()`, with every candidate named relative to that root. Everything that follows inherits that assumption, which is why a plan for another repository and a plan naming `build.rs` both report one hundred per cent missing.

The plan changes the scan into a list of **bases**, each a directory with its own naming space:

```text
base            candidates named as
project root    src/index.js                    (conventional roots, unchanged)
declared root   src/main.rs                     (relative to that root)
```

A candidate carries `{ file, name, base }` - the absolute path to read, the name the plan must use, and the base it came from. The detectors (`detectComponents`, `detectEndpoints`, `detectEntities`, `detectFields`) read `file` and report `name`; nothing else in the pipeline changes shape. The diff then tries, in order: a scanned candidate whose name matches, an existing file resolved against a base, an existing directory whose scanned files are all declared, the existing rename fallback, and finally `missing`.

Three rules keep the change safe:
1. **No roots declared means today's behaviour, exactly** - one base, the conventional folders, the same candidate names, the same counts. A regression fixture pins this (AC-009, NFR-006).
2. **Read-only** - the scan only calls `readdirSync`, `statSync`, and `readFileSync`, and the only write in the program stays `verification.json` inside the governance folder (NFR-001).
3. **No new dependency** - `fs` and `path` are the whole toolkit, and the extraction into `scripts/lib/verify-roots.js` is a pure-function module the unit tests can require directly (NFR-002).

Exit codes do not move: `1` for `fail`, `0` otherwise, decided by the existing `determineStatus` (NFR-004).

## §2 Declared implementation roots

`plan.architecture.implementationRoots` is an optional array of strings. Each entry is a directory path resolved against the project root, so `../SpecDrive-docs` names a sibling checkout and `apps/web` names a folder inside the repository. Windows separators are accepted and normalized; report names stay slash-separated.

Resolution and walking live in `scripts/lib/verify-roots.js`:

- `resolveDeclaredRoots(projectRoot, entries)` returns `{ roots, errors }` where each root is `{ declared, abs, base }` and each error is `{ declared, reason }` for a path that is missing, unreadable, or not a directory. Empty and absolute entries are rejected by the schema (FR-010), so the resolver only sees relative paths; it still reports a path that escapes to a non-directory rather than throwing.
- `walkRoot(absRoot, options)` walks recursively, skips the existing `IGNORED_DIRS` and `IGNORED_FILES` names, keeps the existing extension filter, and **does not descend into symbolic links** - a link cycle must not hang the run (FR-003).
- A root whose `abs` equals the project root is dropped in favour of the conventional scan: the project root is already covered, and walking it in full would pull `docs/`, `scripts/`, and `tests/` into every report (FR-004).
- Duplicate entries and duplicate resolved paths are walked once (NFR-005).

A declared root that fails to resolve is not skipped quietly. It becomes a `root` entry in `missing`, so the status is `fail`, the console names the root, and the run exits `1` (AC-003, FR-005).

The console line stays one line: `🔍 Scanning roots: src, content + ../SpecDrive-docs (full)`. The report gains `roots: { conventional: [...], declared: [...] }` next to the existing `summary`, and `summary` keeps its five counters untouched (AC-011, NFR-003).

Dependency detection grows the same way: the declared root's `package.json` and `Cargo.toml` are read alongside the project's, plus member manifests one level down, so `Cargo.toml`, `tools/prerender/Cargo.toml`, and their crate names are visible to a plan that declares `dioxus` or `serde` (FR-002).

## §3 Existing-file rule

A component matches when its name resolves to an existing file. The resolver tries the project root first, then each declared root in declaration order; the first hit wins, and the report records the name in that base's own space, so `build.rs` stays `build.rs` when the project root has it and stays `src/main.rs` when the declared root has it.

This is the rule that makes a plan honest about files outside sixteen folders. `README.md`, `nav.json`, `.github/workflows/pages.yml`, and `docs/quickstart.md` all exist and all match now. It cannot manufacture a pass: a name that resolves to nothing still falls through to the rename fallback and then to `missing` (AC-006, FR-006).

Only files match here. A name that resolves to a directory is handled by §4, and a name that resolves to a symlink is followed once with `statSync` but never recursed.

## §4 Directory rule

A component naming an existing directory is a claim about the whole folder, not an existence check. It matches only when every scanned file whose name starts with `<dir>/` in that same base is itself named by another component of the plan. Otherwise the component is `missing` and the report names up to three undeclared files, which is what turns `content/` into a page-inventory assertion instead of a shortcut (AC-007, AC-008).

The rule is scoped per base: candidates carry their base, so `content/` declared against the docs root is checked against that root's `content/` files and never against a same-named folder under the project root.

A directory match claims no file, so it never blocks the rename fallback from claiming one.

## §5 Extra detection

Extra detection keeps its current rule unchanged: a scanned file is `extra` only when it sits in a folder the plan creates a file in and no component names it. A declared root therefore does not flood the report - files in `content/` are reported only because the docs plan declares `content/` and creates pages there, and the fix for an extra is a plan entry, not a scanner change (FR-008).

Candidates from declared roots participate with their own names, and the folder comparison uses the candidate's name, so a folder declared in the plan is the same string on both sides.

## §6 Schema, docs, and tests

`schemas/plan.schema.json` gains `architecture.implementationRoots`: an array of strings, `minLength: 1`, and a pattern that rejects absolute paths (`/...`, `C:\...`) and backslash-only entries while allowing `.` and `../`. `sdrive validate` then fails with the field path, which is the only error a plan author should ever need to read (FR-010).

`docs/commands.md` gains a section under `verify` describing the field, the existing-file rule, the directory rule, and the ordering; the README's verify description gains one sentence and the same ordering. `npm run docs:check` proves both (FR-011).

Tests are layered: `test/unit/verify-roots.test.js` pins the pure helpers (normalization, dedupe, escaping, symlink refusal, directory completeness); `test/test-implementation-roots.js` builds throwaway projects with `test/helpers/sandbox.js` and runs the real CLI for the end-to-end cases (sibling repo, missing root, root-level files, extra scoping, and the no-root regression fixture that must produce byte-identical counts).
