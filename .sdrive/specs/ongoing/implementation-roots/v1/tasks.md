# Verify Implementation Roots — Execution Tasks

 > Production work only. Test authoring and execution belong to `/sdrive:test` (CON-613); each phase ends with a green `npm run ci` in this repository, and P4 ends with an honest `sdrive verify docs-site`.

## P1: Root resolution and scan bases

- [ ] **T1.1** Add the verify-roots helper module
Create scripts/lib/verify-roots.js with resolveDeclaredRoots, walkRoot, normalizeName, resolveExistingPath, and directoryFullyDeclared. Roots resolve against the project root; a missing, unreadable, or non-directory entry returns a named error; walking honours IGNORED_DIRS and IGNORED_FILES, keeps CODE_EXTENSIONS, and never descends into a symlinked directory.
Requirements: FR-001, FR-002, FR-003, FR-005, NFR-001, NFR-005 · Acceptance: AC-001, AC-003, AC-004, AC-014, AC-015

- [ ] **T1.2** Thread scan bases through the pipeline
In scripts/verify.js build one base per conventional root plus one per declared root, dedupe by resolved path, drop a declared root equal to the project root, and give every candidate {file, name, base}. Update detectComponents, detectEndpoints, detectEntities, and detectFields to read entry.file and report entry.name. Print the declared roots on the scan line.
Requirements: FR-002, FR-004, FR-009, NFR-005 · Acceptance: AC-002, AC-015

- [ ] **T1.3** Fail on an unresolvable root and record roots in the report
A root that does not resolve becomes a missing root item naming the entry, so the status is fail and the exit code is 1. Add roots: {conventional, declared} to verification.json without touching the five summary counters.
Requirements: FR-005, NFR-003, NFR-004 · Acceptance: AC-003, AC-011

## P2: Matching rules

- [ ] **T2.1** Match components that name an existing file
After a scanned match misses, resolve the component name against the project root and then each declared root; a hit is a match reported with that base's name. A name that resolves to nothing still falls through to the rename fallback and then to missing.
Requirements: FR-006, NFR-006 · Acceptance: AC-005, AC-006, AC-010

- [ ] **T2.2** Match a directory only when it is fully declared
A component naming an existing directory matches when every scanned candidate from the same base under that prefix is named by another component; otherwise it is missing and the report names up to three undeclared files. A directory match claims no file.
Requirements: FR-007 · Acceptance: AC-007, AC-008

- [ ] **T2.3** Keep extra detection honest across roots
Keep the folder rule: a scanned file is extra only inside a folder the plan creates a file in. Extend dependency detection to read package.json and Cargo.toml from each declared root and its one-level member manifests, so library dependencies of an external repository are visible.
Requirements: FR-002, FR-008 · Acceptance: AC-004, AC-016

## P3: Schema and documentation

Depends on: P1

- [ ] **T3.1** Document implementationRoots in the plan schema
Add architecture.implementationRoots as an array of non-empty strings whose pattern rejects absolute POSIX and Windows paths while allowing . and ../. Confirm sdrive validate reports the field path on an invalid entry.
Requirements: FR-010, NFR-002 · Acceptance: AC-012

- [ ] **T3.2** Write the verify documentation
Document implementationRoots, the existing-file rule, the directory rule, and the matching order in docs/commands.md, and extend the README's verify description with the declared-root sentence and the same order.
Requirements: FR-011 · Acceptance: AC-013

## P4: Evidence

Depends on: P1, P2, P3

- [ ] **T4.1** Unit-test the pure helpers
Cover normalization of Windows separators, dedupe of duplicate and nested roots, the project-root drop, missing/unreadable/non-directory errors, refusal to descend into symlinks, and directory completeness in test/unit/verify-roots.test.js.
Requirements: FR-001, FR-002, FR-003, FR-005, FR-006, FR-007, FR-010, NFR-001, NFR-005 · Acceptance: AC-001, AC-002, AC-003, AC-004, AC-005, AC-006, AC-007, AC-008, AC-012, AC-014, AC-015, AC-016

- [ ] **T4.2** Integration-test the CLI end to end
Build fixtures with test/helpers/sandbox.js: a sibling repository whose files the plan names, a root that does not exist, root-level files named by the plan, an undeclared scanned file inside a declared directory, a declared root that fabricates nothing, and the report's roots field.
Requirements: FR-002, FR-005, FR-006, FR-007, FR-009, NFR-003, NFR-004 · Acceptance: AC-001, AC-002, AC-003, AC-005, AC-007, AC-008, AC-010, AC-011

- [ ] **T4.3** Pin the no-root regression fixture
A fixture with conventional roots and no implementationRoots must produce the same matched, missing, renamed, extra, and withdrawn counts, the same status, and the same exit code as before the change.
Requirements: NFR-006, NFR-004 · Acceptance: AC-009

- [ ] **T4.4** Prove it on the docs-site plan
Correct the docs-site plan to name the files the site actually has, declare ../SpecDrive-docs, and run sdrive verify docs-site until the report is honest - matched for every real component and nothing missing.
Requirements: FR-001, FR-006, FR-007, FR-011 · Acceptance: AC-002, AC-005, AC-007, AC-013
