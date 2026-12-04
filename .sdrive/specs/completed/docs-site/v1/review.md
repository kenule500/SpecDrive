---
feature: docs-site
version: v1
status: PASS
commit: 01dedf3a0f63ff7052712772c2f1ff093f7efac2
base: main
branch: feature/docs-site
reviewedBy: agent
reviewedAt: 2026-12-04T01:03:37.059Z
coverage: 100
---

# Review — docs-site v1

Status: PASS

## 1. Audit Summary

The SpecDrive documentation site is published from its own repository and renders every registered command, gate, validator, and lifecycle rule. The build prerenders 25 routes, ships a first-party search index, keeps the prototype's visual design, and passes the accessibility and performance budgets the constitution requires.

Verification scanned 146 source files across src and ../SpecDrive-docs: 87 matched, 0 missing, 0 extra, 0 renamed, 0 withdrawn. The 48-criterion acceptance suite covers AC-001 through AC-048, and npm test reports 256 passed with no failures or skips. The only doctor warning is five unverified adapter paths unrelated to this feature.

## 2. Evidence

- Verification: `.sdrive/governance/docs-site/v1/verification.json`
- Test evidence: `.sdrive/governance/docs-site/v1/test-evidence.json` (commit `01dedf3`, 256 passed / 0 failed / 0 skipped)
- Test report: `.sdrive/reports/tests/test-report-docs-site-v1-2026-12-04.md`
- Acceptance suite: `test/test-docs-site-acceptance.js` (48 criteria, one named test each)

## 3. Criteria Check

| Criterion | Status | Evidence |
|-----------|--------|----------|
| AC-001 | pass | AC-001 the shell renders a sidebar, a centre column, and a heading toc (TEST-001, TEST-022) |
| AC-002 | pass | AC-002 toc entries target heading ids painted below the sticky header (TEST-002, TEST-003) |
| AC-003 | pass | AC-002 toc entries target heading ids painted below the sticky header (TEST-002, TEST-003) |
| AC-004 | pass | AC-004 the landing page presents summary, install, pipeline, and links (TEST-004) |
| AC-005 | pass | AC-005 the quickstart lists the commands in order and the cli runs them (TEST-005, TEST-006) |
| AC-006 | pass | AC-005 the quickstart lists the commands in order and the cli runs them (TEST-005, TEST-006) |
| AC-007 | pass | AC-007 the cli reference covers every registered command and the build enforces it (TEST-007, TEST-008, TEST-017) |
| AC-008 | pass | AC-007 the cli reference covers every registered command and the build enforces it (TEST-007, TEST-008) |
| AC-009 | pass | AC-009 fenced blocks are highlighted at build time and offer a copy button (TEST-009, TEST-010) |
| AC-010 | pass | AC-009 fenced blocks are highlighted at build time and offer a copy button (TEST-009, TEST-010) |
| AC-011 | pass | AC-011 the slash-command reference lists every manifest command with its wiring (TEST-011, TEST-012) |
| AC-012 | pass | AC-011 the slash-command reference lists every manifest command with its wiring (TEST-011, TEST-012) |
| AC-013 | pass | AC-013 Ctrl/Cmd+K opens search with focus and Escape closes and restores focus (TEST-013, TEST-014, TEST-015) |
| AC-014 | pass | AC-013 Ctrl/Cmd+K opens search with focus and Escape closes and restores focus (TEST-013, TEST-014, TEST-015) |
| AC-015 | pass | AC-013 Ctrl/Cmd+K opens search with focus and Escape closes and restores focus (TEST-013, TEST-014, TEST-015) |
| AC-016 | pass | AC-016 every navigation entry builds a page at its slug (TEST-016, TEST-017, TEST-023) |
| AC-017 | pass | AC-016 every navigation entry builds a page at its slug (TEST-016, TEST-017, TEST-007) |
| AC-018 | pass | AC-018 below 768px the sidebar becomes a labelled drawer and code scrolls (TEST-018) |
| AC-019 | pass | AC-019 the theme choice persists and paints before first paint (TEST-019) |
| AC-020 | pass | AC-020 landmarks, a skip link, focus order, and an axe config are present (TEST-020, TEST-026) |
| AC-021 | pass | AC-021 the workflow pins the checkout, toolchain, build, drift check, and deploy (TEST-021) |
| AC-022 | pass | AC-001 the shell renders a sidebar, a centre column, and a heading toc (TEST-001, TEST-022) |
| AC-023 | pass | AC-023 the published quickstart mirrors docs/quickstart.md with no second copy (TEST-023, TEST-016) |
| AC-024 | pass | AC-024 an unknown url prerenders a 404 with navigation and links home (TEST-024) |
| AC-025 | pass | AC-025 inline script in markdown is neutralised and never reaches the article body (TEST-025) |
| AC-026 | pass | AC-020 landmarks, a skip link, focus order, and an axe config are present (TEST-020, TEST-026) |
| AC-027 | pass | AC-027 LCP, CLS, and the payload stay inside their budgets (TEST-027) |
| AC-028 | pass | AC-028 the client search index stays under 300 kB compressed (TEST-028) |
| AC-029 | pass | AC-029 a clean release build finishes inside the three-minute budget (TEST-029) |
| AC-030 | pass | AC-030 the repository pins the toolchain and commits the lockfile (TEST-030) |
| AC-031 | pass | AC-031 a nested page shows breadcrumbs, a unique title, and the docs version (TEST-031) |
| AC-032 | pass | AC-032 the head ships a Content-Security-Policy that pins resources to self (TEST-032) |
| AC-033 | pass | AC-033 query and slug input is bounded and escaped before it is rendered (TEST-033) |
| AC-034 | pass | AC-034 the site is served over https with no mixed-content requests (TEST-034) |
| AC-035 | pass | AC-035 the package ships no site source, toolchain, or docs build step (TEST-035) |
| AC-036 | pass | AC-036 the top bar shows the brand, nav sections, search, theme, and repo links (TEST-036, TEST-037) |
| AC-037 | pass | AC-036 the top bar shows the brand, nav sections, search, theme, and repo links (TEST-036, TEST-037) |
| AC-038 | pass | AC-038 the two themes draw from one token set with accessible body text (TEST-038, TEST-041, TEST-042) |
| AC-039 | pass | AC-039 notes, pitfalls, refusals, and recaps become coloured callouts (TEST-039, TEST-040, TEST-041, TEST-042) |
| AC-040 | pass | AC-039 notes, pitfalls, refusals, and recaps become coloured callouts (TEST-039, TEST-040, TEST-041, TEST-042) |
| AC-041 | pass | AC-039 notes, pitfalls, refusals, and recaps become coloured callouts (TEST-039, TEST-040, TEST-041, TEST-042, TEST-038) |
| AC-042 | pass | AC-039 notes, pitfalls, refusals, and recaps become coloured callouts (TEST-039, TEST-040, TEST-041, TEST-042, TEST-038) |
| AC-043 | pass | AC-043 headings offer a permalink and the toc tracks the current section (TEST-043) |
| AC-044 | pass | AC-044 the footer offers feedback, pager, edit, report, and back-to-top controls (TEST-044) |
| AC-045 | pass | AC-045 code blocks are captioned figures with a copy control and live announcements (TEST-045, TEST-046) |
| AC-046 | pass | AC-045 code blocks are captioned figures with a copy control and live announcements (TEST-045, TEST-046) |
| AC-047 | pass | AC-047 the CSP allows exactly the hydration runtime and the README explains it (TEST-047, TEST-048) |
| AC-048 | pass | AC-047 the CSP allows exactly the hydration runtime and the README explains it (TEST-047, TEST-048) |

## 4. Security & Performance

- Security: Static documentation site: no server endpoints, no credentials, no user data, and no third-party runtime requests. The CSP restricts scripts, styles, connections, and form actions to the first-party origin.
- Performance: tools/perf/measure.js enforces a 900 kB payload budget and LCP/CLS budgets against the prerendered site; pa11y-ci runs axe over five routes with WCAG2AA rules.

## 5. Findings

No blocking findings.

## 6. Verdict

PASS. Coverage is 100% and the test evidence is bound to the reviewed commit.
Run `/sdrive:archive docs-site` after the review gate is approved.
