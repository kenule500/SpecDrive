# Test report — implementation-roots v1

- Commit: `47ed2c0`
- Command: `sdrive test implementation-roots` (`npm test`, node:test TAP)
- Result: **208 passed / 0 failed / 0 skipped** (exit 0)
- Evidence: `.sdrive/governance/implementation-roots/v1/test-evidence.json`
- Red-before-green: not enforced for this version (`governance.redGreen` is off)

## Suites

| Suite | What it proves |
|-------|----------------|
| `test/test-implementation-roots-acceptance.js` | One test per acceptance criterion AC-001 to AC-016. Each prints its `TEST-###` id so the run records provenance. |
| `test/test-implementation-roots.js` | End-to-end: declared roots extend the scan, a bad root fails with drift code 7, a folder component asserts its inventory. |
| `test/unit/verify-roots.test.js` | The resolver in isolation: relative resolution, rejected roots, duplicate and nested roots, ignored folders, name normalisation. |
| rest of `test/` | Regression surface: 192 unrelated tests stay green, so the change is additive. |

## Acceptance criteria

| Criterion | Test | Suite |
|-----------|------|-------|
| AC-001 | TEST-001 | `test/test-implementation-roots-acceptance.js` |
| AC-002 | TEST-002 | `test/test-implementation-roots-acceptance.js` |
| AC-003 | TEST-003 | `test/test-implementation-roots-acceptance.js` |
| AC-004 | TEST-004 | `test/test-implementation-roots-acceptance.js` |
| AC-005 | TEST-005 | `test/test-implementation-roots-acceptance.js` |
| AC-006 | TEST-006 | `test/test-implementation-roots-acceptance.js` |
| AC-007 | TEST-007 | `test/test-implementation-roots-acceptance.js` |
| AC-008 | TEST-008 | `test/test-implementation-roots-acceptance.js` |
| AC-009 | TEST-009 | `test/test-implementation-roots-acceptance.js` |
| AC-010 | TEST-010 | `test/test-implementation-roots-acceptance.js` |
| AC-011 | TEST-011 | `test/test-implementation-roots-acceptance.js` |
| AC-012 | TEST-012 | `test/test-implementation-roots-acceptance.js` |
| AC-013 | TEST-013 | `test/test-implementation-roots-acceptance.js` |
| AC-014 | TEST-014 | `test/test-implementation-roots-acceptance.js` |
| AC-015 | TEST-015 | `test/test-implementation-roots-acceptance.js` |
| AC-016 | TEST-016 | `test/test-implementation-roots-acceptance.js` |

## Notes

- The acceptance suite caught `implementationRoots: ["./"]` normalising to an empty path. Trailing slashes are now stripped before the leading `./`, so `.` and `./` collapse to the project root (fixed in the reviewed commit).
- `sdrive verify implementation-roots` passes on the same commit: 10 matched / 0 missing / 0 extra / 0 renamed / 0 withdrawn.
