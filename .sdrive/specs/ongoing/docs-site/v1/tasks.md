# Dioxus Documentation Site for SpecDrive — Execution Tasks

> Production work only. Test authoring and execution belong to `/sdrive:test` (CON-613); each phase ends with a green site build and, where this repository changes, the governance validator.

## P1: Content foundation and build pipeline

- [ ] **T1.1** Scaffold the standalone docs repository and pin the toolchain
  Create ../SpecDrive-docs as its own git repository with Cargo.toml (dioxus 0.7 router and fullstack, build dependencies), Dioxus.toml, rust-toolchain.toml, a committed Cargo.lock, README, LICENSE, and .gitignore; no package.json and no npm publish path.
  Requirements: FR-020, NFR-008 · Acceptance: AC-030, AC-035

- [ ] **T1.2** Define the navigation manifest and loader
  Add nav.json at the repository root (sections, order, titles, descriptions, source paths for content/ and the SpecDrive checkout, slugs) and a typed loader that rejects duplicate slugs and unknown sections.
  Requirements: FR-002, NFR-007 · Acceptance: AC-016

- [ ] **T1.3** Resolve the SpecDrive reference checkout
  Read SDRIVE_SRC (default ../SpecDrive), verify docs/, README.md, commands/manifest.json, src/index.js, package.json, and logo.png exist, record the commit and package version, and fail naming the resolved path and the missing input.
  Requirements: FR-016, NFR-007 · Acceptance: AC-023, AC-031

- [ ] **T1.4** Build the Markdown pipeline
  build.rs walks every nav source, parses optional frontmatter, renders Markdown with pulldown-cmark, derives heading slugs and each page's table of contents, writes the search documents, the sitemap, and a generated content module.
  Requirements: FR-002, FR-003, FR-013, FR-016, FR-017, NFR-007 · Acceptance: AC-002, AC-016, AC-017, AC-022

- [ ] **T1.5** Escape untrusted markup and emit the CSP
  Configure the renderer to escape raw HTML and event attributes, add the unknown-language plain-text fallback, and inject the Content-Security-Policy and no-referrer meta elements into every page head.
  Requirements: FR-019, NFR-004, NFR-009, NFR-010 · Acceptance: AC-010, AC-025, AC-032

- [ ] **T1.6** Highlight code at build time
  Run syntect over every fenced block and emit pre/code markup with token spans and a language class, keeping the client free of highlighting JavaScript.
  Requirements: FR-009, NFR-001 · Acceptance: AC-009

- [ ] **T1.7** Enforce page coverage in the build
  Assert that every nav entry resolves, no Markdown page under content/ or docs/ is orphaned, and every CLI command and manifest slash command has a page; fail the build naming the missing item.
  Requirements: FR-006, FR-007, FR-017, NFR-007 · Acceptance: AC-007, AC-011, AC-017

## P2: App shell and navigation

Depends on: P1

- [ ] **T2.1** Compose the app root, router, and SSG configuration
  Implement main.rs with the Routable enum (/ , /docs/:section/:slug, catch-all), the layout Outlet, ServeConfig incremental rendering, and a static_routes server function listing every route.
  Requirements: FR-001, FR-013 · Acceptance: AC-001, AC-022

- [ ] **T2.2** Build the sidebar with a mobile drawer
  Sectioned sidebar with active-page highlighting, aria-current, collapsible sections, and a labelled drawer toggle below 768 px.
  Requirements: FR-003, FR-011, NFR-003 · Acceptance: AC-001, AC-018

- [ ] **T2.3** Add the table of contents and deep-link restore
  Render the generated TOC with scroll-spy, smooth scrolling that accounts for the sticky header, and one-time hash restore after hydration.
  Requirements: FR-003 · Acceptance: AC-002

- [ ] **T2.4** Add breadcrumbs, version badge, and previous/next
  Breadcrumb trail, the documentation version read from package.json at build time, and a prev/next footer that follows navigation order.
  Requirements: FR-003, FR-018 · Acceptance: AC-003, AC-031

- [ ] **T2.5** Render a real 404
  Catch-all route with a search affordance and recovery links, emitted as 404.html so the static host answers with a 404 status.
  Requirements: FR-014 · Acceptance: AC-024

## P3: Reading experience

Depends on: P1, P2

- [ ] **T3.1** Add copy-to-clipboard to code blocks
  A copy control per block using navigator.clipboard with a legacy fallback and an accessible live-region confirmation.
  Requirements: FR-009 · Acceptance: AC-009

- [ ] **T3.2** Ship client-side search
  Build the index at build time and add the modal: Ctrl/Cmd+K, focus trap, ranked results with breadcrumb and snippet, arrow/enter navigation, a no-results state, and query trimming with a length cap.
  Requirements: FR-008, NFR-002, NFR-010 · Acceptance: AC-013, AC-014, AC-015, AC-028, AC-033

- [ ] **T3.3** Theme system without a flash
  Light, dark, and system choices persisted in localStorage, an external pre-hydration boot script that is CSP-safe, and theme tokens for both modes.
  Requirements: FR-010 · Acceptance: AC-019

- [ ] **T3.4** Design the landing page
  Hero, install command with copy, a CSS pipeline diagram, and entry cards to the quickstart, CLI reference, and governance guides.
  Requirements: FR-004 · Acceptance: AC-004

- [ ] **T3.5** Build the design system and responsive CSS
  Tokens for colour, space, and type; prose styles; visible focus rings; breakpoints; reduced-motion handling; and a system font stack so no external font request exists.
  Requirements: FR-011, FR-012, NFR-001, NFR-003 · Acceptance: AC-018, AC-020, AC-027

## P4: Content authoring

Depends on: P2

- [ ] **T4.1** Write overview and architecture pages
  What SpecDrive is, the pipeline, what a governed feature looks like on disk, and the directory structure, sourced from README.md and the system reference.
  Requirements: FR-016 · Acceptance: AC-023

- [ ] **T4.2** Write getting-started and the end-to-end quickstart
  Install, init, constitution, propose, approve, apply, test, review, and archive, with expected output and the resulting tree or gate state after every state change.
  Requirements: FR-005 · Acceptance: AC-005, AC-006

- [ ] **T4.3** Write the CLI reference
  One section per registered command with purpose, usage, options, exit codes, and examples derived from docs/commands.md and the live --help output.
  Requirements: FR-006 · Acceptance: AC-007, AC-008

- [ ] **T4.4** Write the slash-command and gate reference
  Every manifest command with its agent file, gates, validators, written artifacts, and permission rule.
  Requirements: FR-007 · Acceptance: AC-011, AC-012

- [ ] **T4.5** Write governance deep dives
  Gates and approvals, traceability, schemas, versions and archive, evidence and review, and descoped work.
  Requirements: FR-016 · Acceptance: AC-023

- [ ] **T4.6** Write the integration guides
  Groups and waves, worktrees, batch mode, migrations, the MCP server and tools, team and permissions, the dashboard, and CI integration.
  Requirements: FR-016 · Acceptance: AC-023

- [ ] **T4.7** Wire navigation and docs reuse
  Map README and docs/*.md from the reference checkout into nav sections, add the new guide pages under content/, and confirm every page is reachable and no page text is duplicated.
  Requirements: FR-002, FR-016, NFR-005, NFR-007 · Acceptance: AC-016, AC-023, AC-026

## P5: Quality and delivery

Depends on: P3, P4

- [ ] **T5.1** Emit metadata, canonical URLs, sitemap, and robots
  Per-page title, description, canonical, and Open Graph tags; sitemap.xml and robots.txt; HTTPS-only URLs; and a check that every page carries the CSP meta element.
  Requirements: FR-013, NFR-009, NFR-011 · Acceptance: AC-022, AC-032, AC-034

- [ ] **T5.2** Run the accessibility pass
  Landmarks, skip link, focus order, dialog semantics, contrast, and reduced motion, with an axe scan of five representative pages wired into CI.
  Requirements: FR-012, NFR-003 · Acceptance: AC-020

- [ ] **T5.3** Harden no-JS and unknown-route behaviour
  Confirm the prerendered HTML carries content and working links without JavaScript, and that 404.html is emitted and served with a 404 status.
  Requirements: FR-012, FR-014, NFR-005 · Acceptance: AC-024, AC-026

- [ ] **T5.4** Enforce the performance budget
  Measure initial compressed payload, LCP, and CLS on a representative page, then trim routes and features until the budget holds.
  Requirements: NFR-001 · Acceptance: AC-027

- [ ] **T5.5** Add the Pages build-and-deploy workflow
  A GitHub Actions job in the docs repository that checks out SpecDrive at the pinned ref into _reference/SpecDrive, installs pinned Rust and dx, caches cargo and dx, runs the build and coverage checks, keeps the build under three minutes, then uploads and deploys the Pages artifact.
  Requirements: FR-015, NFR-006 · Acceptance: AC-021, AC-029

- [ ] **T5.6** Link the site from the package README
  Add the published site URL to the specdrive-cli README, keep docs/*.md as the canonical sources, and confirm npm pack --dry-run contains no site files.
  Requirements: FR-020 · Acceptance: AC-035

## Definition of done for the proposal

- Every acceptance criterion has at least one task above and one planned test in `/sdrive:test`.
- `node .sdrive/scripts/validate-governance.js` passes for spec, plan, tasks, and traceability.
- The site build passes with page coverage enforced, and the package repo's lint and docs check stay green.

## P6: Design parity with the approved prototype

- [x] **T6.1** Add the design-token sheet and self-host the type
Extend `assets/app.css` with the design's colour, radius, spacing, and type scale as custom properties for both themes, including the indigo accent and the 4.5:1 body-text contrast; self-host Inter and JetBrains Mono woff2 subsets under `assets/fonts/` and drop the external font reference (FR-022, NFR-014, AC-038, AC-048).
- [x] **T6.2** Build the top bar
Extend the inline top bar in `src/main.rs`: brand, Docs chip, Learn to getting-started, Reference to workflow and reference, Operations to governance and guides with the active section derived from the current route, search trigger, theme control, and GitHub/npm links (FR-021, AC-036).
- [x] **T6.3** Add the reading-progress indicator
Extend the inline reading-progress bar in `src/main.rs`: a 2 px scroll-linked bar, aria-hidden, pointer-events none, static under reduced motion (FR-021, NFR-013, AC-037).
- [x] **T6.4** Render callouts, disclosures, task lists, and tables
Extend the directive pass in `build.rs`: parse `[!NOTE]`-style markers into callouts and `::: deepdive|challenge` into disclosures with answers present and `open`; wrap tables in a scroll container; style task-list checkboxes; print a warning and fall back for unknown directives (FR-019, AC-039, AC-042).
- [x] **T6.5** Render tab groups
  Parse `::: tabs` / `:: tab` into an accessible tablist with arrow-key support; render every panel in order when JavaScript is unavailable (FR-023, NFR-013, NFR-015, AC-041).
- [x] **T6.6** Add heading permalinks and TOC scroll spy
  Give each heading a stable id and an `h-anchor` control; observe headings with IntersectionObserver to mark the current TOC entry; add "Back to top" (FR-024, AC-043).
- [x] **T6.7** Extend the page footer
  Add the "Was this page helpful?" control and "Edit this page"/"Report an issue" links resolved from the page source path, keeping prev/next (FR-025, AC-044).
- [x] **T6.8** Caption code blocks and copy from them
  Wrap highlighted output in a captioned figure with a copy control and an aria-live confirmation, with an execCommand fallback; copy the install chip command in place (FR-026, AC-045, AC-046, EC-013).
- [x] **T6.9** Document and enforce the CSP
  Keep the shipped policy, record each allowance and its reason in the README, and fail the build when a page lacks the meta policy (FR-027, NFR-012, AC-047, AC-048).
- [x] **T6.10** Guard the directive syntax
  Extend the nav/source guard so a malformed directive fails the build with file and line, and document the four directive forms for authors (NFR-015, EC-011).

