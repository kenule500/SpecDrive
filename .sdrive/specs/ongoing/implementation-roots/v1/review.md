---
feature: implementation-roots
version: v1
status: PASS
commit: 01dedf3a0f63ff7052712772c2f1ff093f7efac2
base: main
branch: feature/docs-site
reviewedBy: agent
reviewedAt: 2026-12-04T01:03:37.059Z
coverage: 100
---

# Review — implementation-roots v1

Status: PASS

## 1. Audit Summary

Plans can declare implementation roots outside the conventional folders, and sdrive verify scans those trees. A component resolves wherever it lives, a folder component asserts its full inventory, and missing, unreadable, absolute, or empty roots fail with drift exit code 7 instead of being skipped.

Verification scanned src: 10 matched, 0 missing, 0 extra. The 16-criterion acceptance suite covers AC-001 through AC-016, and the full npm test run reports 256 passed with no failures or skips.

## 2. Evidence

- Verification: `.sdrive/governance/implementation-roots/v1/verification.json`
- Test evidence: `.sdrive/governance/implementation-roots/v1/test-evidence.json` (commit `01dedf3`, 256 passed / 0 failed / 0 skipped)
- Test report: `.sdrive/reports/tests/test-report-implementation-roots-v1-2026-12-04.md`
- Acceptance suite: `test/test-implementation-roots-acceptance.js` (16 criteria, one named test each)

## 3. Criteria Check

| Criterion | Status | Evidence |
|-----------|--------|----------|
| AC-001 | pass | a declared root resolves a component to the file it names (TEST-001, TEST-002) |
| AC-002 | pass | a declared root resolves a component to the file it names (TEST-001, TEST-002, TEST-004) |
| AC-003 | pass | a missing root fails the run with the drift code (TEST-003, TEST-009) |
| AC-004 | pass | the scan line names every root and the matched count includes declared files (TEST-002, TEST-004) |
| AC-005 | pass | a repository file outside the conventional folders resolves (TEST-005, TEST-006, TEST-010) |
| AC-006 | pass | a repository file outside the conventional folders resolves (TEST-005, TEST-006, TEST-010) |
| AC-007 | pass | a folder component matches when every scanned file is declared (TEST-007, TEST-008) |
| AC-008 | pass | a folder component matches when every scanned file is declared (TEST-007, TEST-008) |
| AC-009 | pass | a missing root fails the run with the drift code (TEST-003, TEST-009) |
| AC-010 | pass | a repository file outside the conventional folders resolves (TEST-005, TEST-006, TEST-010) |
| AC-011 | pass | the report keeps five counters and records declared roots (TEST-011) |
| AC-012 | pass | validate rejects empty and absolute roots (TEST-012) |
| AC-013 | pass | the documentation check passes and describes the field and rules (TEST-013) |
| AC-014 | pass | verification leaves declared files untouched (TEST-014) |
| AC-015 | pass | the project root is walked once when declared twice (TEST-015) |
| AC-016 | pass | files in a declared root are not extra without a folder claim (TEST-016) |

## 4. Security & Performance

- Security: The scanner reads local files and follows no symlinks; declared roots cannot be absolute, and paths are confined beneath the project root or an approved declared root.
- Performance: The scan is a single bounded directory walk with an extension allowlist and an ignore list; no network or database work is performed.

## 5. Findings

No blocking findings.

## 6. Verdict

PASS. Coverage is 100% and the test evidence is bound to the reviewed commit.
Run `/sdrive:archive implementation-roots` after the review gate is approved.
