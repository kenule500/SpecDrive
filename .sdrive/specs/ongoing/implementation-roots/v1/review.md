---
feature: implementation-roots
version: v1
status: PASS
commit: 47ed2c04b1f9cc70abbf6956279d26ad196e0639
base: main
branch: feature/docs-site
reviewedBy: agent
reviewedAt: 2026-12-03T22:00:28.861Z
coverage: 100
---

# Review — implementation-roots v1

Status: PASS

## 1. Audit Summary

A plan can now declare `architecture.implementationRoots`, and `sdrive verify` scans those
repositories in addition to the conventional folders under the project root. A component
naming an existing file resolves wherever it lives, and a folder component asserts its
inventory - every scanned file beneath it must be named by another component. A root that
is empty, absolute, unreadable, or missing fails the run with drift code 7 instead of being
skipped. Plans without roots keep the previous behaviour exactly.

Evidence at `47ed2c0`: `sdrive verify implementation-roots` PASS
(10 matched, 0 missing, 0 extra, 0 renamed, 0 withdrawn), `sdrive test implementation-roots`
208 passed / 0 failed / 0 skipped, and the 16-criterion acceptance suite prints TEST-001
through TEST-016 so every criterion has a passing test on record.

## 2. Evidence

- Verification: `.sdrive/governance/implementation-roots/v1/verification.json`
- Test evidence: `.sdrive/governance/implementation-roots/v1/test-evidence.json` (commit `47ed2c0`)
- Acceptance suite: `test/test-implementation-roots-acceptance.js` (16 tests, one per criterion)
- Behaviour suite: `test/test-implementation-roots.js` and `test/unit/verify-roots.test.js`

## 3. Criteria Check

| Criterion | Status | Evidence |
|-----------|--------|----------|
| AC-001 | pass | A declared root is scanned and its root-level files resolve (TEST-001) |
| AC-002 | pass | The scan line names conventional and declared roots and the matched count includes declared files (TEST-002) |
| AC-003 | pass | A missing root fails with exit 7, names the root, and records the drift (TEST-003) |
| AC-004 | pass | node_modules inside a declared root is neither scanned nor reported extra (TEST-004) |
| AC-005 | pass | build.rs, nav.json, README.md, and .github/workflows/pages.yml resolve outside the conventional folders (TEST-005) |
| AC-006 | pass | A component that exists nowhere stays missing and fails the run (TEST-006) |
| AC-007 | pass | A folder component matches when every scanned file beneath it is declared (TEST-007) |
| AC-008 | pass | A folder component fails when an undeclared file sits beneath it (TEST-008) |
| AC-009 | pass | A plan without roots scans the conventional tree exactly as before (TEST-009) |
| AC-010 | pass | A declared root that does not match the plan reports the components missing (TEST-010) |
| AC-011 | pass | The report keeps its five counters and records declared roots additively (TEST-011) |
| AC-012 | pass | validate rejects empty and absolute roots and names implementationRoots (TEST-012) |
| AC-013 | pass | docs:check passes and docs/commands.md documents the field, the existing-file rule, and the folder-inventory rule (TEST-013) |
| AC-014 | pass | Verification leaves declared files with their content and modification time (TEST-014) |
| AC-015 | pass | . and ./ collapse to the project root and it is walked conventionally once (TEST-015) |
| AC-016 | pass | A name under a declared root is not extra on its own (TEST-016) |

## 4. Change Scope

`scripts/verify.js`, `scripts/lib/verify-roots.js`, the governance schema and docs, plus the
new acceptance suite. The change is additive: a plan without `implementationRoots` resolves
through the same conventional scan it used before (TEST-009).

## 5. Issues Found

- **low** `scripts/lib/verify-roots.js` - the acceptance suite caught `implementationRoots:
  ["./"]` normalising to an empty path; trailing slashes are now stripped before the leading
  `./`, so `.` and `./` collapse to the project root. Fixed before this review at `47ed2c0`;
  no further fix is required.

## 6. Recommendations

None. The field is documented, validated, and covered by a passing test per criterion.

## 7. Security & Performance

- Security: not applicable - the feature reads plan-declared directories and writes only
  governance JSON; it adds no network, secret, or dependency surface.
- Performance: not applicable - verify walks each declared tree once per run and has no
  runtime path; no performance NFR applies.

## 8. Handoff

Ready for `/sdrive:archive implementation-roots` after the human approves the review gate:

```bash
sdrive approve implementation-roots review
```
