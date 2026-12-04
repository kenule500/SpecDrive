---
title: Verify Implementation Roots
status: backlog
version: v1
created: 2026-12-02
updated: 2026-12-02
---

# Verify Implementation Roots

## Overview

- **Problem Statement**: `sdrive verify` diffs a plan only against code beneath `process.cwd()`, and only inside a fixed list of sixteen conventional folders (`src`, `app`, `lib`, `pages`, `server`, `internal`, `cmd`, `pkg`, `api`, `apps`, `packages`, `crates`, `components`, `messages`, `locales`, `i18n`, `content`). Two ordinary plans therefore cannot pass. A feature implemented in another repository - the documentation site at `../SpecDrive-docs`, which CON-107 requires to stay out of this package - is reported one hundred per cent missing, so the implementation gate refuses to open on evidence nobody can produce. And a plan that names a file at the repository root (`build.rs`, `nav.json`, `README.md`, `.github/workflows/pages.yml`) is reported missing even when the file exists and the plan names it exactly, because no candidate root contains it.
- **Proposed Solution**: Let a plan declare `architecture.implementationRoots`, an optional array of repository-relative directories - normally `../<repo>` - whose files satisfy its components; walk each declared root and name its candidates relative to that root. Then teach the diff engine that a component naming an existing file is satisfied by that file wherever it lives, and that a component naming an existing directory is satisfied only when every scanned file beneath it is named by the plan, so a folder claim can never hide an orphan. Plans that declare no roots keep today's behaviour exactly.
- **Target Audience**: Maintainers of features implemented in a sibling repository, and maintainers of ordinary features whose plans name root-level manifests, CI workflows, and documents.
- **Assumptions**:
  - `plan.json` is trusted governance input: it lives in `.sdrive/governance/` and is validated by `schemas/plan.schema.json` before verify reads it.
  - A declared root is read, never written; verification stays a read-only pass over the tree.
  - The conventional scan under the project root is unchanged when no root is declared.
  - Node's `fs` and `path` are the whole toolkit; no runtime dependency is added (CON-204).
  - Report names stay slash-separated and relative, as they are today.

## User Stories

### US-001: Verify a feature that ships in another repository

As a maintainer whose feature's code lives in a sibling repository, I want `sdrive verify` to check that repository, so the implementation gate stops refusing on evidence nobody can produce.

**Acceptance Criteria:**
- AC-001: Given a plan declaring `architecture.implementationRoots` as `["../docs-app"]` and that directory containing `src/main.rs`, when `sdrive verify <feature>` runs, then the `src/main.rs` component is reported matched with its file path and the report records the declared root.
- AC-002: Given the same plan, when verify runs in a terminal, then the scan line names the conventional roots and every declared root, and the matched count includes files found only inside a declared root.
- AC-003: Given a plan declaring a root that does not exist, when verify runs, then the report's status is `fail`, the output names that root, and the process exits with the drift code `7` - the same code every failing verification returns.
- AC-004: Given a declared root containing a `node_modules/` directory with source files, when verify runs, then those files are neither matched nor reported extra.
- AC-016: Given a declared root whose files the plan does not name, when verify runs, then no scanned file under that root is reported extra unless the plan creates a file in the same folder.

### US-002: Name root-level files and folders in a plan

As a maintainer writing a plan, I want to name any existing file or folder in the repository, so a plan is not forced to pretend the only files that exist are inside sixteen folders.

**Acceptance Criteria:**
- AC-005: Given a component naming an existing repository file outside every scanned root - `build.rs`, `nav.json`, `README.md`, or `.github/workflows/pages.yml` - when verify runs, then the component is matched with that file's path.
- AC-006: Given a component naming a path that exists nowhere, when verify runs, then it stays in `missing` and the status is `fail`.
- AC-007: Given a component naming an existing directory whose scanned files are all named by other components, when verify runs, then the directory component is matched.
- AC-008: Given a component naming an existing directory that contains a scanned file no component names, when verify runs, then the directory component is reported missing and the output names the undeclared file.
- AC-010: Given a declared root that exists but whose files do not match the plan's component names, when verify runs, then those components are reported missing - a declared root never fabricates a match.

### US-003: Keep existing plans honest and unchanged

As a maintainer with plans that already verify, I want the new rules to leave my reports alone, so a tool upgrade does not silently change what my gates mean.

**Acceptance Criteria:**
- AC-009: Given a plan without `implementationRoots` and a project with conventional roots, when verify runs, then `matched`, `missing`, `renamed`, `extra`, `withdrawn`, the status, and the exit code are identical to the current implementation.
- AC-011: Given a plan with `implementationRoots`, when the report is written, then `summary` keeps its five counters and the declared roots are recorded in an additive field existing readers can ignore.
- AC-014: Given a declared root, when verify runs, then every file under it keeps its content and modification time.
- AC-015: Given a plan declaring the project root twice - as `.` and as `./` - when verify runs, then the project root is walked once and only through the conventional folders.

### US-004: Document and validate the new plan field

As a maintainer reading the docs or a schema error, I want the field and both matching rules written down, so I do not have to read `verify.js` to trust a pass.

**Acceptance Criteria:**
- AC-012: Given `plan.json` whose `implementationRoots` contains an empty string or an absolute path, when `sdrive validate` runs, then validation fails and names `implementationRoots`.
- AC-013: Given the shipped documentation, when `npm run docs:check` runs, then it passes and the verify documentation describes the field, the existing-file rule, and the directory rule.

## Functional Requirements

- **FR-001:** `plan.json` MUST accept an optional `architecture.implementationRoots` array of repository-relative directory paths, and `sdrive verify` MUST resolve every entry against the project root.
- **FR-002:** Verify MUST walk every declared root recursively, honour the existing `IGNORED_DIRS` and `IGNORED_FILES` sets, keep the existing code-extension filter, and name each candidate relative to its declared root.
- **FR-003:** Verify MUST NOT follow directory symlinks while walking a declared root, so a link cycle cannot hang the run.
- **FR-004:** A declared root that resolves to the project root MUST be scanned exactly as the conventional scan scans it, not walked a second time.
- **FR-005:** A declared root that is missing, unreadable, or not a directory MUST fail the run and name the root, rather than being skipped.
- **FR-006:** A component MUST match when its name, resolved against the project root, is an existing file.
- **FR-007:** A component naming an existing directory MUST match only when every scanned file inside that directory is named by another component of the same plan.
- **FR-008:** Extra detection MUST keep its current rule - only files inside a folder the plan creates are candidates - so files under a declared root do not flood the report.
- **FR-009:** The console scan line MUST name the conventional roots and every declared root.
- **FR-010:** `schemas/plan.schema.json` MUST document `architecture.implementationRoots` and reject empty and absolute entries.
- **FR-011:** `docs/commands.md` and the README MUST describe the field and both matching rules.

## Non-Functional Requirements

- **NFR-001:** Verification MUST remain read-only: no file under a declared root may be created, modified, or deleted.
- **NFR-002:** The change MUST NOT add a runtime dependency; it uses `fs` and `path` only (CON-204).
- **NFR-003:** The report MUST stay additive - `summary` keeps `matched`, `missing`, `renamed`, `extra`, and `withdrawn`, so the dashboard and the gate keep reading it unchanged.
- **NFR-004:** Exit codes MUST stay 1 for `fail` and 0 otherwise, and documented exit codes MUST stay accurate (CON-203).
- **NFR-005:** Declaring N roots MUST NOT walk any root twice, and the walk MUST stay linear in the number of files.
- **NFR-006:** A plan that declares no root MUST produce the same counts and the same status as the current implementation (CON-601 regression floor).

## Edge Cases

- **EC-001:** A declared root equal to the project root. Expected: treated as the conventional scan, with no second walk and no extra flood.
- **EC-002:** Duplicate or nested declared roots. Expected: each real directory is walked once.
- **EC-003:** A declared root that points at a file. Expected: failure naming the root.
- **EC-004:** Windows separators in the field (`..\SpecDrive-docs`). Expected: normalized, and report names stay slash-separated.
- **EC-005:** A component named as a project-relative path (`../SpecDrive-docs/src/main.rs`). Expected: matched by the existing-file rule.
- **EC-006:** A component using a brace glob while roots are declared. Expected: the glob still expands and matches as it does today.
- **EC-007:** A plan declaring roots and no components. Expected: the existing empty-diff rule applies - status `warn`, never `pass`.

## Dependencies

- **Reuse:** `scripts/lib/resolution.js` - `isResolved`/`resolutionOf` decide whether a plan item is withdrawn; declared roots must not change that.
- **Reuse:** `scripts/lib/governance-paths.js` - locates the plan and the report inside the version folder.
- **Reuse:** `scripts/verify.js` - the existing scan, diff, and report pipeline that the change extends.
- **Reuse:** `test/helpers/sandbox.js` - every new test builds a throwaway project there.

## Risks

- **RISK-001:** A plan could declare a root outside the checkout and make verify read unrelated trees. Mitigation: verification stays read-only, the schema documents the intent, and the plan itself is a review-gated artifact (CON-604).
- **RISK-002:** The directory rule could turn previously passing plans into failures if one names an existing folder with an undeclared file. Mitigation: the rule only fires for components that name an existing directory; everything else keeps today's semantics, and the regression fixture pins that.
- **RISK-003:** Two declared roots may contain the same relative name. Mitigation: roots are walked in declaration order and the first match wins; the report records the file path actually matched.

## Security Baseline

| ID | Control | Status | Rationale |
|----|---------|--------|-----------|
| CON-511 | Authentication | NOT APPLICABLE | The feature adds no account surface; verify runs locally under the operator's own identity. |
| CON-512 | Authorization | NOT APPLICABLE | There is no access split to enforce; approvals stay in `workflow-state.json` (CON-604). |
| CON-513 | Security Headers | NOT APPLICABLE | No HTTP surface, no rendered page, no headers to set. |
| CON-514 | Rate Limiting | NOT APPLICABLE | No network listener is added. |
| CON-515 | Input Validation | REQUIRED | `implementationRoots` is new plan input: the schema rejects empty and absolute entries, and verify rejects a root that is missing or not a directory (FR-005, FR-010). |
| CON-516 | XSS Protection | NOT APPLICABLE | The feature renders nothing; it prints plain names and paths to the terminal. |
| CON-517 | CSRF Protection | NOT APPLICABLE | No cookie-authenticated mutation and no HTTP endpoint. |
| CON-518 | Environment Security | NOT APPLICABLE | No credentials or tokens are involved. |
| CON-519 | HTTPS / HSTS | NOT APPLICABLE | No URL is produced or fetched. |

## Out of Scope

- Moving the documentation site or any other deliverable back into this repository (CON-107).
- Scanning hidden folders (`.github/`, `.sdrive/`) by default; a plan names such files explicitly, and the existing-file rule matches them.
- Rewriting the report schema or renaming its counters.
