---
title: Dioxus Documentation Site for SpecDrive
status: backlog
version: v1
created: 2026-11-30
updated: 2026-12-02
---

# Dioxus Documentation Site for SpecDrive

## Overview

- **Problem Statement**: SpecDrive ships 65 kB of command reference, agent instructions, and schema notes as raw repository Markdown, and the published surface is a GitHub README. A developer cannot browse it, cannot search it, and cannot follow a single end-to-end path from install to archive without stitching six files together. Every neighbouring spec-driven tool presents a browsable docs site; SpecDrive does not.
- **Proposed Solution**: Build a static documentation site with Dioxus 0.7, pre-rendered to HTML and hydrated in the browser. Content stays in the package repository's Markdown, pulled into the site build from a pinned SpecDrive checkout and addressed by one navigation manifest and rendered by a build-time pipeline that also produces the per-page table of contents, the search index, highlighted code, and per-page metadata. The reading experience follows the TanStack docs pattern: persistent section sidebar, centre prose column, in-page table of contents, previous/next footer, Ctrl/Cmd+K search, light/dark themes, and a 404 that helps.
- **Target Audience**: Developers adopting SpecDrive, agent and workflow authors extending its slash commands, and maintainers publishing usage documentation.
- **Assumptions**:
  - The site lives in its own repository at ../SpecDrive-docs (github.com/kenule500/specdrive-docs), so the specdrive-cli package stays JavaScript-only (CON-107).
  - The build reads docs/*.md, README.md, commands/manifest.json, src/index.js, package.json, and logo.png from a SpecDrive checkout resolved through SDRIVE_SRC (default ../SpecDrive).
  - Dioxus 0.7.x is the target and dx is available in CI.
  - GitHub Pages is the host; there is no application server at runtime.
  - Documentation is English-only in v1.
  - The existing docs/*.md files are accurate enough to publish; corrections happen in place, not in a copy.

## User Stories

### US-001: Browse the documentation like a modern docs site

As a developer evaluating SpecDrive, I want a three-pane documentation site with section navigation, an in-page table of contents, and previous/next links, so that I can move through the material without losing my place.

**Acceptance Criteria:**
- AC-001: Given any documentation page, when it is rendered, then a persistent left sidebar lists every section and page, the content occupies the centre column, and a right-hand table of contents lists every heading on the page with an anchor link.
- AC-002: Given a page with headings, when I select a table-of-contents entry, then the URL hash updates and the matching heading scrolls into view below the sticky header.
- AC-003: Given the last page of a section, when I reach the footer, then the previous and next links follow navigation order and are hidden only at the first and last page of the whole site.
- AC-004: Given the site root, when it loads, then a landing page presents the product summary, the install command, the workflow pipeline, and links into the quickstart and the CLI reference.
- AC-024: Given an unknown URL, when it is requested, then a 404 page renders with the sidebar, a search prompt, and links to the home and quickstart pages, and the static host serves an HTTP 404 status.

### US-002: Complete the quickstart without reading source

As a developer new to SpecDrive, I want an end-to-end quickstart with the real commands and the output they produce, so that I can adopt the workflow in one sitting.

**Acceptance Criteria:**
- AC-005: Given the quickstart page, when I follow it from top to bottom against SpecDrive v1.1, then every command runs (npm install, sdrive init, /sdrive:constitution, /sdrive:propose, sdrive approve, /sdrive:apply, /sdrive:test, /sdrive:review, /sdrive:archive) and produces the documented result.
- AC-006: Given a quickstart step that changes project state, when I complete it, then the page shows the resulting file tree, gate state, or sdrive status output so I can confirm the step worked.

### US-003: Look up any terminal command

As a developer using the CLI, I want a reference page for every sdrive command with syntax, options, exit codes, and examples, so that I never have to guess a flag or read the source.

**Acceptance Criteria:**
- AC-007: Given the CLI reference, when the site is built, then it contains one section per command registered in src/index.js, and the build fails naming any registered command that has no reference section.
- AC-008: Given a command section, when I read it, then it states the command's purpose, usage syntax, options and flags, exit codes, and at least one runnable example.
- AC-009: Given a fenced code block, when it renders, then it is syntax highlighted at build time and offers a copy button that copies the exact source and announces success.
- AC-010: Given a fenced block with an unknown language, when it renders, then it falls back to escaped plain text without failing the build.

### US-004: Understand slash commands and gates

As a workflow author, I want a page for every /sdrive:* command with its agent file, gates, permissions, and artifacts, so that I can extend or debug the workflow safely.

**Acceptance Criteria:**
- AC-011: Given the slash-command reference, when built, then it lists every command in commands/manifest.json with its description, agent file, gates, and validators.
- AC-012: Given a slash-command page, when I read it, then it names the artifacts the command writes and the human gates it pauses at.

### US-005: Find a topic instantly

As a returning reader, I want instant client-side search with a keyboard shortcut, so that I can jump straight to a topic.

**Acceptance Criteria:**
- AC-013: Given any page, when I press Ctrl/Cmd+K, then a search dialog opens with focus in its input, and Escape closes it and restores focus to the trigger.
- AC-014: Given a query, when I type, then results are ranked by title, then section, then body match and show breadcrumb and snippet; Arrow Up/Down moves the selection and Enter opens the highlighted page.
- AC-015: Given a query with no matches, when results settle, then the dialog states that nothing matched and offers section shortcuts instead of an empty list.

### US-006: Publish docs without touching Rust

As a maintainer, I want to add or edit documentation in Markdown plus one navigation manifest entry, so that content changes never require writing components.

**Acceptance Criteria:**
- AC-016: Given a Markdown file under content/ or docs/ of the SpecDrive checkout that is listed in nav.json, when the site builds, then the page appears at its slug with no Rust change.
- AC-017: Given a navigation entry whose source file is missing, or a Markdown page that is not reachable from the navigation, when the site builds, then it fails naming the entry or the orphan file.
- AC-023: Given docs/quickstart.md is edited in the SpecDrive repository, when the site is rebuilt, then the published quickstart reflects the edit and no second copy of that text exists in the docs repository.

### US-007: Read on a phone, in dark mode, with a screen reader

As a mobile or assistive-technology user, I want a drawer navigation, a persistent theme choice, and semantic markup, so that the documentation works on my device and with my tooling.

**Acceptance Criteria:**
- AC-018: Given a viewport narrower than 768 px, when I open a page, then the sidebar becomes a drawer opened by a labelled button, the content takes the full width, and code blocks scroll horizontally instead of overflowing.
- AC-019: Given I choose light, dark, or system, when I navigate to another page, then the choice persists and the page paints in the chosen theme without a flash of the other theme.
- AC-020: Given keyboard or screen-reader use, when I traverse a page, then landmarks, a skip link, a logical focus order, and correct dialog semantics are present, and an axe scan of the representative pages reports no violations.

### US-008: Ship the site automatically

As a maintainer, I want CI to build the static site and deploy it to GitHub Pages, so that docs publish on every merge without manual steps.

**Acceptance Criteria:**
- AC-021: Given a merge to main in the docs repository, when the docs workflow runs, then it checks out SpecDrive at the pinned ref, installs the pinned Rust toolchain and dx, builds the static site, fails on documentation drift, and deploys the built directory to GitHub Pages.
- AC-022: Given the built output, when a static host serves a page, then the response is prerendered HTML with a unique title, description, canonical URL, and Open Graph tags, and the build emits sitemap.xml and robots.txt.

### US-009: Trust the build with markup and credentials

As the project owner, I want a build that cannot execute injected markup and stays reproducible, so that publishing docs does not widen the project's attack surface.

**Acceptance Criteria:**
- AC-025: Given a Markdown page containing a script element or an event-handler attribute, when the site is built, then the output contains escaped text and no executable script.
- AC-029: Given a clean CI runner with a warm dependency cache, when the docs build runs, then it completes in under three minutes.
- AC-030: Given the repository, when a contributor checks out the docs site, then rust-toolchain.toml pins the toolchain and a committed Cargo.lock resolves the build.
- AC-032: Given a built page, when I inspect its head, then a Content-Security-Policy meta element forbids inline script and framing, and the page carries a no-referrer policy.
- AC-033: Given a search query or route slug containing control characters, markup, or an over-long string, when it is processed, then it is bounded and escaped and the site does not render it as markup.
- AC-034: Given the deployed site, when I load any page, then all assets and canonical links use HTTPS and no request is blocked as mixed content.

### US-010: Fast, versioned reading

As a reader on a slow connection or returning to a specific version, I want a light initial payload, quick search, and a version badge, so that I can trust what I read is current and it loads quickly.

**Acceptance Criteria:**
- AC-026: Given JavaScript is disabled, when I open a page, then its full content and navigation links are present in the HTML.
- AC-027: Given a mid-tier mobile device on a 4G profile, when I load a representative page, then LCP is at most 2.5 s, cumulative layout shift is at most 0.1, and the initial compressed payload is at most 900 kB.
- AC-028: Given the search index, when it is built, then it is at most 300 kB compressed and a query completes in at most 16 ms on the reference machine.
- AC-031: Given a nested page, when it renders, then breadcrumbs show Docs > Section > Page and the header shows the documentation version read from package.json at build time.

### US-011: Keep the site out of the published package

As a package maintainer, I want the documentation site in its own repository, so that `npm publish` ships only CLI code and this repository stays a JavaScript project.

**Acceptance Criteria:**
- AC-035: Given the specdrive-cli repository, when I inspect it, then it contains no site source, Rust toolchain, or docs build step, the published package contains only CLI files, and its README links to the published site.

### US-012: Navigate the documented shell the design specifies

As a reader arriving from the product site, I want the documentation to open with the same top bar, section navigation, and reading aids as the approved design, so that the docs feel like one product rather than a separate microsite.

**Acceptance Criteria:**
- AC-036: Given any page, when it renders, then a sticky top bar shows the brand mark with a "Docs" chip, the section links Learn, Reference, and Operations with the current section marked active, the search trigger, the theme control, and links to the GitHub repository and the npm package.
- AC-037: Given a page longer than the viewport, when I scroll, then a two-pixel reading-progress bar above the top bar tracks scroll depth, ignores pointer events, is hidden from assistive technology, and does not animate when the reader prefers reduced motion.
- AC-038: Given either theme, when I read body text and interface labels, then colours, radii, spacing, and type sizes come from one set of CSS custom properties, body text meets a contrast ratio of at least 4.5:1, and no page ships a hard-coded colour outside those tokens.

### US-013: Read structured content the way the design presents it

As a developer working through a guide, I want callouts, disclosures, tabbed install commands, checklists, tables, and anchored headings, so that the material stays scannable instead of becoming one long wall of prose.

**Acceptance Criteria:**
- AC-039: Given a blockquote marked as a note, pitfall, refusal, or recap, when the page renders, then it becomes a coloured callout with an icon, a heading, and a semantic role, and its body is escaped exactly like ordinary prose.
- AC-040: Given a deep-dive or challenge block, when the page renders, then it becomes a disclosure with a summary line, the answer is present in the prerendered HTML, and the control opens and closes from the keyboard.
- AC-041: Given a tab group such as the package-manager examples, when it renders, then the tabs expose the tablist, tab, and tabpanel roles, arrow keys move between tabs, exactly one panel is visible at a time, and with JavaScript disabled every panel is visible in order.
- AC-042: Given a task list or a table, when it renders, then checklist items show their checked state, wide tables scroll inside the content column with a header that stays visible, and neither element pushes the page sideways.
- AC-043: Given any heading, when I hover or focus it, then a permalink control appears that copies or opens the heading anchor, the table of contents highlights the section I am reading as I scroll, and a "Back to top" control returns me to the start of the page.
- AC-044: Given the end of a page, when I reach the footer, then a "Was this page helpful?" control records a privacy-preserving answer, the previous and next links remain, and "Edit this page" and "Report an issue" links point at the exact source file in the SpecDrive repository.

### US-014: Copy what the docs tell me to run

As a reader following a command, I want a copy control on every snippet and on the install chip, so that I can paste the exact command without retyping it.

**Acceptance Criteria:**
- AC-045: Given a fenced code block, when it renders, then it becomes a captioned figure that names the language or label, offers a copy button that writes the exact source to the clipboard, announces success through a live region, and reports failure without throwing.
- AC-046: Given the landing page install chip, when I activate its copy control, then the install command is copied and the control confirms it in place.
- AC-047: Given a built page, when I inspect its head, then the Content-Security-Policy allows exactly the directives the client runtime needs - inline style and script for the hydration payload, and eval or wasm-unsafe-eval for the interpreter - and the README explains why each allowance exists.
- AC-048: Given a loaded page, when I watch the network panel, then every request is first-party: no font, icon, analytics, or CDN request leaves the site.

## Requirements

### Functional Requirements
- FR-001: The documentation site MUST be a Dioxus 0.7 application at the root of its own repository (specdrive-docs) using the first-party router, and MUST pre-render every page to static HTML that hydrates on the client. (AC-001, AC-022)
- FR-002: The site MUST build pages from Markdown sources listed in nav.json at the docs repository root, with no page content hard-coded in Rust components. (AC-016, AC-017)
- FR-003: The site MUST provide a three-pane layout with a persistent section sidebar, the page body, and a page table of contents, plus previous/next navigation in reading order. (AC-002, AC-003)
- FR-004: The site root MUST serve a landing page with the product summary, install command, workflow pipeline, and entry links. (AC-004)
- FR-005: The site MUST include an end-to-end quickstart covering install, init, constitution, propose, approval, apply, test, review, and archive, showing the state change after every step. (AC-005, AC-006)
- FR-006: The site MUST document every CLI command registered in src/index.js with purpose, usage, options, exit codes, and a runnable example. (AC-007, AC-008)
- FR-007: The site MUST document every slash command in commands/manifest.json with its agent file, gates, validators, written artifacts, and permission rules. (AC-011, AC-012)
- FR-008: The site MUST offer client-side full-text search over titles, sections, and body text, opened with Ctrl/Cmd+K, ranked, keyboard operable, with a no-results state. (AC-013, AC-014, AC-015)
- FR-009: The site MUST syntax-highlight code blocks at build time and provide a copy-to-clipboard control that copies the exact source. (AC-009, AC-010)
- FR-010: The site MUST offer light, dark, and system themes, persist the choice, and paint the correct theme before hydration. (AC-019)
- FR-011: The site MUST be responsive, replacing the sidebar with a labelled drawer below 768 px. (AC-018)
- FR-012: The site MUST meet WCAG 2.2 AA: landmarks, skip link, focus order, dialog semantics, and reduced-motion support. (AC-020, AC-026)
- FR-013: The site MUST emit per-page metadata (title, description, canonical, Open Graph) plus sitemap.xml and robots.txt. (AC-022)
- FR-014: The site MUST serve a 404 page for unknown routes, with navigation, search, and recovery links. (AC-024)
- FR-015: A GitHub Actions workflow MUST build and deploy the site to GitHub Pages on pushes to main. (AC-021)
- FR-016: The site MUST read docs/*.md and README.md from a SpecDrive checkout resolved at build time rather than copying that text into the docs repository. (AC-023)
- FR-017: The site build MUST fail when a CLI command, slash command, navigation entry, or Markdown source is missing from the site, when a nav entry points at a missing file, or when the SpecDrive checkout lacks an expected input. (AC-007, AC-017)
- FR-018: The site MUST show breadcrumbs and a documentation version badge derived from package.json at build time. (AC-031)
- FR-019: The Markdown pipeline MUST escape raw HTML by default and MUST NOT emit executable script or event-handler attributes from content. (AC-025)
- FR-020: The documentation site MUST live in its own repository and MUST NOT be built, published, or required by the specdrive-cli package. (AC-035)
- FR-021: The site MUST render a sticky top bar carrying the brand and Docs chip, the section-level links Learn, Reference, and Operations with the active section marked, the search trigger, the theme control, and repository and package links, plus a reading-progress indicator. (AC-036, AC-037)
- FR-022: The site MUST drive every colour, radius, spacing, and type value from one token set with light and dark values, meeting 4.5:1 contrast for body text. (AC-038)
- FR-023: The Markdown pipeline MUST support callouts, disclosures, tab groups, task lists, and tables, authored from Markdown alone and rendered without per-page components. (AC-039, AC-040, AC-041, AC-042)
- FR-024: The site MUST give every heading a permalink control, highlight the current section in the table of contents while scrolling, and offer a back-to-top control. (AC-043)
- FR-025: The site MUST end each page with a feedback control, previous and next links, and source links for editing and reporting an issue on the exact file. (AC-044)
- FR-026: The site MUST render fenced code as a captioned figure with a copy control and an announced result, and MUST copy the landing-page install command in place. (AC-045, AC-046)
- FR-027: The site MUST ship a Content-Security-Policy that matches the client runtime's actual requirements and documents each allowance. (AC-047, AC-048)

### Non-Functional Requirements
- NFR-001: On a mid-tier mobile device on a 4G profile, a representative page MUST reach LCP at most 2.5 s with CLS at most 0.1, and the initial compressed payload MUST stay at most 900 kB. (AC-027)
- NFR-002: The search index MUST stay at most 300 kB compressed and queries MUST complete in at most 16 ms. (AC-028)
- NFR-003: Every shipped page MUST meet WCAG 2.2 AA and pass an axe scan with zero violations. (AC-020)
- NFR-004: Rendered content MUST be safe against stored XSS: raw HTML is escaped unless a sanitizer explicitly allows it (CON-516). (AC-025)
- NFR-005: The site MUST remain readable with JavaScript disabled and MUST support the last two versions of Chrome, Firefox, Safari, and Edge. (AC-026)
- NFR-006: A CI build with a warm dependency cache MUST complete in under three minutes. (AC-029)
- NFR-007: Adding a page MUST require only a Markdown file and a navigation entry; duplicated page text MUST NOT exist. (AC-016, AC-023)
- NFR-008: The build MUST be reproducible: rust-toolchain.toml pins the toolchain and Cargo.lock is committed. (AC-030)
- NFR-009: Every page MUST carry a Content-Security-Policy that forbids inline script and framing, plus a no-referrer policy (CON-513). (AC-032)
- NFR-010: Route slugs and search queries MUST be bounded and escaped before use (CON-515). (AC-033)
- NFR-011: The published site MUST be HTTPS-only with no mixed content (CON-519). (AC-034)
- NFR-012: The page policy MUST be the narrowest policy the client runtime can execute under: inline style and script are limited to the hydration payload, eval or wasm-unsafe-eval is granted only for interpreter and module loading, and framing control is delegated to hosting headers because a meta element cannot set frame-ancestors. (AC-047)
- NFR-013: Every interactive control - tabs, disclosures, copy buttons, search, the drawer, and feedback - MUST be keyboard operable and expose its state through ARIA, so an axe scan still reports zero violations. (AC-038, AC-041, AC-042)
- NFR-014: The site MUST make no third-party runtime request: no font, icon, analytics, or CDN host, so the design's type system is either self-hosted or the system stack. (AC-048)
- NFR-015: Every content component MUST be authorable from Markdown with no Rust change, preserving the single-source rule for page text. (AC-039, AC-040, AC-041)

## UI/UX & Data Requirements

- **Layout**: three panes on desktop — section sidebar (with active trail), prose column capped near 72ch, and a sticky in-page table of contents; single column with a drawer below 768 px.
- **Navigation**: grouped sections from `nav.json`; breadcrumbs and a docs version badge on every page; previous/next follows flattened navigation order.
- **Reading**: build-time syntax highlighting, per-block copy, horizontal scroll inside code blocks, callouts for cautions, tables with sticky headers on wide content.
- **Search**: overlay dialog on Ctrl/Cmd+K with ranked results, breadcrumb, snippet, arrow/enter selection, and a no-results state.
- **Theme**: light, dark, and system, persisted to localStorage and painted by an external boot script before hydration.
- **Data**: page documents (source path, slug, title, description, body, headings); navigation manifest; generated search documents and index; documentation version and source commit read from the SpecDrive checkout.

## Security Baseline

Expands the CON-51x controls required for this feature. Controls marked NOT APPLICABLE are recorded with their rationale, not omitted.

| ID | Control | Status | Rationale | How this feature satisfies it |
|----|---------|--------|-----------|-------------------------------|
| CON-511 | Authentication | NOT APPLICABLE | Static documentation has no accounts or sessions. | No auth surface is introduced. |
| CON-512 | Authorization | NOT APPLICABLE | All content is public by design. | No protected resources. |
| CON-513 | Security Headers | REQUIRED | Static hosting cannot set response headers. | CSP and referrer policy are emitted as meta elements in every page head (NFR-009, AC-032). |
| CON-514 | Rate Limiting | NOT APPLICABLE | There is no request-processing server. | Hosting-layer rate limits are out of scope; no dynamic endpoint exists. |
| CON-515 | Input Validation | REQUIRED | Route slugs and the search query are user input. | Slugs are validated against the manifest; queries are trimmed, length-capped, and never rendered as markup (NFR-010, AC-033). |
| CON-516 | XSS Protection | REQUIRED | Markdown content is rendered into HTML. | Raw HTML is escaped by the renderer; no event attributes survive (NFR-004, AC-025). |
| CON-517 | CSRF Protection | NOT APPLICABLE | The site performs no state-changing request. | No forms, cookies, or mutation endpoints. |
| CON-518 | Environment Security | REQUIRED | The build reads a second repository and deploys with workflow credentials. | The reference checkout is a public, read-only clone; the Pages deployment uses workflow-scoped secrets and no secret is committed. |
| CON-519 | HTTPS / HSTS | REQUIRED | The published site is public. | All assets and canonicals are HTTPS; Pages enforces HTTPS (NFR-011, AC-034). |

## Edge Cases & Error States

- EC-001: A request for a URL with no matching route. → The 404 page renders with navigation, search, and recovery links, and the static host returns HTTP 404.
- EC-002: A nav.json entry points at a Markdown file that does not exist. → The build fails, naming the nav entry and the missing path.
- EC-003: A Markdown page exists but no navigation entry reaches it. → The build fails and names the orphan file.
- EC-004: Markdown contains raw HTML such as a script element or an on* attribute. → The markup is escaped and rendered as visible text; no script or handler reaches the page.
- EC-005: A deep link opens a page with a heading hash. → After hydration the target heading is scrolled into view below the sticky header, once, without visible jumping.
- EC-006: A search query contains only punctuation, control characters, or thousands of characters. → The query is trimmed and bounded; the dialog shows the no-results state and never renders query text as markup.
- EC-007: A code block line is wider than the content column. → The block scrolls horizontally on its own without scrolling the page or shrinking the text.
- EC-008: A page has no h2 headings. → The table of contents shows a short empty-state note instead of an empty panel.
- EC-009: The SSG build runs without network access on a clean machine. → The build fails with a message naming the missing dependency; it never emits a partially populated site.
- EC-010: The SpecDrive reference checkout is missing, incomplete, or behind the expected layout. → The build fails, names SDRIVE_SRC and the missing input, prints the resolved commit, and never falls back to copied text.
- EC-011: A callout or tab block declares a type the renderer does not know. → The block renders as an ordinary blockquote or plain list, the build prints a warning naming the file and line, and the page still succeeds.
- EC-012: JavaScript is unavailable. → Callouts and tables render normally, disclosures are expanded, all tab panels are listed in order, and copy controls are omitted rather than shown as dead buttons.
- EC-013: The clipboard API is blocked by the browser. → The copy control falls back to selecting the code text, the failure is announced, and no console error is thrown.
- EC-014: A heading appears twice on one page. → Both headings get distinct stable anchors, the table of contents lists both, and neither permalink collides.

## Detailed Usage Coverage

The site documents the tool as it actually ships, not a subset:

- **Introduction and architecture**: what SpecDrive is, the lifecycle pipeline, what a governed feature looks like on disk, the directory structure.
- **Getting started**: installation, update, `sdrive init`, `/sdrive:constitution`, then a single end-to-end quickstart from propose to archive with the expected output at every state change.
- **Terminal reference**: one page per CLI command (47 commands parsed from `src/index.js` in the reference checkout), each with purpose, usage, options, exit codes, and an example, grouped as project, feature, gate, review, version, team, migration, adapter, config, MCP, and utility commands.
- **Slash commands**: one page per manifest command (17 commands parsed from `commands/manifest.json` in the reference checkout), each with its agent file, gates, validators, artifacts, and permissions.
- **Core workflow**: propose, design, apply, test, review, secure, archive — with the gate a human must pass at each step and the artifact each step writes.
- **Governance**: gates and approvals, traceability, JSON schemas, versions and archive, descoped work, test evidence, teams and permissions.
- **Guides**: groups and waves, worktrees, batch mode, migrations from other frameworks, the MCP server and its tools, the dashboard, CI integration, and tool support.
- **Troubleshooting and FAQ**: the failure modes the CLI reports and what to do about them.

## Out of Scope

- Archived documentation versions: only the current docs are published; per-version archives are deferred.
- Translated documentation: English only in v1.
- Comments, accounts, and forums.
- An interactive API playground or a browser-based spec editor.
- Site analytics beyond a privacy-preserving page counter, if one is added at all.
- Search over CHANGELOG history; only current pages are indexed.

## Dependencies & Risks

**Dependencies**
- `dioxus` (library): 0.7.x, features: router, fullstack for SSG; pinned in Cargo.toml. skill: dioxus
- `dioxus-cli (dx)` (library): Build/serve tooling, installed in CI and pinned to the Dioxus version. skill: dioxus-cli
- `pulldown-cmark` (library): Build-time Markdown to HTML; raw HTML escaped by policy.
- `syntect` (library): Build-time syntax highlighting, no client-side highlighter.
- `serde` (library): Nav manifest and generated content deserialisation.
- `serde_json` (library): Nav manifest, search index, and package.json version read.
- `walkdir` (library): Content discovery during the build.
- `web-sys` (library): localStorage for the theme choice and scrollIntoView for anchors.
- `GitHub Pages` (external): Static host via Actions deploy-pages; HTTPS enforced.
- `SpecDrive reference checkout` (internal): docs/*.md, README.md, commands/manifest.json, src/index.js, package.json, and logo.png read from a checked-out commit; SDRIVE_SRC selects it.
- `logo.png (existing)` (internal): Copied once into the docs repository as a brand asset; page text is never copied.

**Risks**
- RISK-001: Dioxus 0.7 APIs move between releases. Mitigation: Pin exact versions, isolate router and SSG usage in T2.1, upgrade deliberately.
- RISK-002: The WASM payload grows past the budget. Mitigation: Build-time rendering so content works before hydration; trim features and enforce the payload budget in T5.4.
- RISK-003: A second toolchain slows CI. Mitigation: Cache cargo and dx, and run the docs job only when docs paths change.
- RISK-004: Prerendered HTML disagrees with the hydrated DOM. Mitigation: One content pipeline and no runtime data fetching.
- RISK-005: README, docs/*.md, and the site drift apart. Mitigation: The site build compares nav targets, orphan files, CLI commands, and manifest commands; the package repo's docs check stays unchanged.
- RISK-006: Third-party fonts add licence, privacy, and layout risk. Mitigation: System font stack only; no external font or CDN requests.
- RISK-007: The docs build breaks when the package repository moves files. Mitigation: One expected-input list, fail fast naming the missing input and the resolved commit, and print the SHA in the footer and the deploy log.
