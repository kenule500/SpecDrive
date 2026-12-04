# Dioxus Documentation Site for SpecDrive — Technical Plan

## 1. Architecture and stack

A static, pre-rendered documentation site built with Dioxus 0.7 and its first-party router, living in its own repository (../SpecDrive-docs) beside the Node CLI package. A build-time Rust pipeline reads the navigation manifest, pulls Markdown from content/ (pages written here) and docs/ (the package repository's canonical docs) through a resolved SpecDrive checkout, and emits one HTML document per route plus a JSON search index, a sitemap, and a generated Rust content module. The app hydrates on the client for search, theme switching, the mobile drawer, copy buttons, and scroll-spy. Nothing is fetched at runtime and no server is required.

```text
SpecDrive-docs/ # standalone repository, no npm package
├── Cargo.toml # dioxus 0.7 (router, fullstack), build-time pulldown-cmark, syntect, serde, walkdir
├── Dioxus.toml # app name SpecDrive Docs, out_dir dist
├── rust-toolchain.toml # Rust 1.100.1 pinned for the build
├── Cargo.lock
├── build.rs # reference checkout -> Markdown, directives, TOC, search, coverage
├── nav.json # sections -> pages -> sources (content/ or checkout docs/)
├── assets/ # app.css (tokens + prose), site.js (theme, search, copy, drawer, scroll spy), fonts/, images/
├── content/ # pages written here (getting started, governance, operations, reference guides)
├── src/model.rs # Page, Toc, NavItem, SearchDoc, Group — the data model the build fills
├── src/main.rs # router, shell, landing, docs page, 404, inline components
├── tools/prerender/ # fullstack server -> one index.html per route, sitemap.xml, robots.txt, 404.html
├── tools/perf/measure.js # gzip payload budget plus LCP/CLS via headless Chromium
├── a11y.json # pa11y-ci + axe over five representative pages
└── .github/workflows/pages.yml # build, coverage and payload checks, Pages deploy
```

The build input is the SpecDrive checkout at `SDRIVE_SRC` (default `../SpecDrive`); CI checks it out beside the site.

Anti-redundancy: `docs/*.md`, `README.md`, the command list, and the slash-command manifest are read from the SpecDrive checkout, never copied into this repository. `scripts/check-docs.js` in the package repo stays unchanged; the site build enforces page coverage instead. Page text has exactly one home.

## 2. App shell and routing

Routes: `/` (landing), `/docs/:section/:slug` (page), and a catch-all 404 emitted as `404.html`. The layout owns the sticky header, sidebar, prose column, TOC, and footer. SSG uses the fullstack incremental renderer with a `static_routes` server function so every route is prerendered into `dist/` (FR-001, FR-014, FR-018).

| Route | Content | Requirements |
|-------|---------|--------------|
| `/` | Landing: value proposition, install command, pipeline, entry cards | FR-004 |
| `/docs/:section/:slug` | One Markdown page with sidebar, TOC, breadcrumbs, prev/next | FR-003, FR-016 |
| `*` | 404 with search prompt and recovery links | FR-014 |

## 3. Content pipeline

`build.rs` is the only place that turns Markdown into site content:

1. Resolve the SpecDrive checkout from `SDRIVE_SRC` (default `../SpecDrive`), verify every expected input exists, and record its commit SHA and package version (AC-031, EC-010).
2. Read `nav.json`; reject duplicate slugs, unknown sections, and entries whose source is missing (AC-017).
3. Read each source from `content/` or the checkout; optional frontmatter overrides nav metadata.
4. Render with `pulldown-cmark`, escaping raw HTML and `on*` attributes (FR-019).
5. Derive heading slugs and the per-page TOC, including duplicate-heading suffixes.
6. Highlight fenced code with `syntect`, falling back to escaped plain text for unknown languages (FR-009).
7. Enforce coverage: every CLI command parsed from the checkout's `src/index.js` and every command in `commands/manifest.json` has a page (FR-017, AC-007).
8. Emit page records, the search documents, `sitemap.xml`, and a generated `content()` module consumed by the app.

Failures are hard errors with the file and the input that could not be resolved, so CI never publishes a partially built site (EC-002, EC-003, EC-009, EC-010).

## 4. Rendering and code blocks

Server-rendered HTML is the source of truth: no client-side Markdown parser ships in the WASM bundle. Code blocks keep the exact source in `data-code` for copying; highlighting is spans, not innerHTML from user content. Unknown languages render escaped text (AC-010).

## 5. Search, theme, responsive

- Search: build-time documents (slug, title, section, body, headings) and an in-memory ranker; modal opened by Ctrl/Cmd+K, focus-trapped, arrow/enter navigation, no-results state (FR-008, NFR-002).
- Theme: an inline boot script in the document head sets the class before paint from localStorage; the toggle offers light/dark/system (FR-010).
- Responsive: sidebar becomes a labelled drawer under 768 px with focus return; content column caps at ~72ch (FR-011).
- Scroll-spy uses IntersectionObserver; reduced-motion disables smooth scrolling (FR-012).

## 6. Content authoring

New pages are Markdown under `content/`; pages from the package repository are read through the checkout, not copied. The plan's page inventory:

| Section | Pages | Source |
|---------|-------|--------|
| Introduction | What SpecDrive is; why it exists; architecture and directory layout | README.md, SpecDrive-Complete-System-Reference.md |
| Getting started | Installation, update, project init, constitution, end-to-end quickstart | README.md, docs/quickstart.md, new quickstart walkthrough |
| Core workflow | propose, design, apply, test, review, secure, archive, update-propose, version:new | docs/agents.md, docs/commands.md |
| Terminal reference | 47 command pages grouped by purpose | docs/commands.md, live CLI |
| Slash commands | 17 command pages with agent, gates, artifacts, permissions | commands/manifest.json, docs/agents.md |
| Governance | gates and approvals, traceability, schemas, archive, descoped work, evidence, permissions | docs/schemas.md, agents/02, agents/09 |
| Guides | groups and waves, worktrees, batch mode, migrations, MCP, dashboard, CI, tool adapters | docs/commands.md, docs/tool-adapters.md, README.md |
| Troubleshooting | failure modes and recovery; FAQ | docs/commands.md exit codes, src/lib/*.js |

## 7. Quality and security

- **NFR-004**: The renderer escapes raw HTML and event attributes before emitting page HTML; no content is trusted.
- **NFR-009**: Every page head carries a meta Content-Security-Policy (default-src 'self'; script-src 'self'; frame-ancestors 'none') plus referrer no-referrer, since the static host cannot set headers.
- **NFR-010**: Route slugs are validated against nav.json at build time and at request time; the search query is trimmed to 64 characters and rendered as text only.
- **NFR-011**: Canonical URLs, sitemap entries, and asset URLs are HTTPS-only; no external font or script request exists.

Accessibility is treated as a gate: landmarks, skip link, focus order, dialog semantics, contrast, and reduced motion, with an axe scan of five representative pages (NFR-003, AC-020).

## 8. Delivery and CI

One workflow in the docs repository builds and deploys it: checkout both repositories (SpecDrive into `_reference/SpecDrive` at a pinned ref), pinned Rust + `dx`, cargo and `dx` caches, the SSG build, the coverage and payload-budget checks, then `upload-pages-artifact` and `deploy-pages` on `main` (FR-015, NFR-006).

## 9. Drift checks and single source

The single-source rule is enforced by the site build, not by the package repository:

- every nav entry resolves inside `content/` or the resolved checkout;
- every Markdown file in `content/` and `docs/` is reachable from the nav (no orphans);
- every CLI command from the checkout's `src/index.js` and every manifest slash command has a page.

The build fails naming the missing item, so a page cannot silently disappear (FR-017). `scripts/check-docs.js` keeps its current job in the package repo and is not modified.

## 10. Data model and flow

Build time: resolve SDRIVE_SRC -> verify inputs -> nav.json -> resolve sources in content/ and the checkout -> parse frontmatter and Markdown -> escape raw HTML -> pulldown-cmark HTML -> heading slugs and TOC -> syntect highlighting -> page records, search documents, sitemap -> generated Rust values over the `src/model.rs` types and static HTML routes. Runtime: initial HTML is served and hydrated; the client resolves the theme from localStorage before paint, wires search, copy, drawer, and scroll-spy, and never fetches content.

- **Page** (create): section:string, slug:string, title:string, description:string, lead:string, source:string, toc:Toc[], body:string
- **Toc** (create): level:number, text:string, anchor:string
- **NavItem** (create): section:string, section_title:string, title:string, slug:string, description:string, badge:string
- **SearchDoc** (create): route:string, title:string, section:string, body:string
- **Group** (create): id:string, label:string, nav:string

## 11. Dependencies

| Dependency | Type | Action | Notes |
|------------|------|--------|-------|
| `dioxus` | library | add | 0.7.x, features: router, fullstack for SSG; pinned in Cargo.toml. skill: dioxus |
| `dioxus-cli (dx)` | external | add | Build/serve tooling installed in CI and pinned to the Dioxus version; not a crate dependency of the site. skill: dioxus-cli |
| `pulldown-cmark` | library | add | Build-time Markdown to HTML; raw HTML escaped by policy. |
| `syntect` | library | add | Build-time syntax highlighting, no client-side highlighter. |
| `serde` | library | add | Nav manifest and generated content deserialisation. |
| `serde_json` | library | add | Nav manifest, search index, and package.json version read. |
| `web-sys` | library | add | localStorage for the theme choice and scrollIntoView for anchors; declared under the wasm32 target table so the parser reads target-specific dependency sections too. |
| `GitHub Pages` | external | add | Static host via Actions deploy-pages; HTTPS enforced. |
| `SpecDrive reference checkout` | internal | add | docs/*.md, README.md, commands/manifest.json, src/index.js, package.json, logo.png read at build time; SDRIVE_SRC selects it. |

## 12. Risks and sequencing

- **RISK-001**: Dioxus 0.7 APIs move between releases. — Pin exact versions, isolate router and SSG usage in T2.1, upgrade deliberately.
- **RISK-002**: The WASM payload grows past the budget. — Build-time rendering so content works before hydration; trim features and enforce the payload budget in T5.4.
- **RISK-003**: A second toolchain slows CI. — Cache cargo and dx, and run the docs job only when docs paths change.
- **RISK-004**: Prerendered HTML disagrees with the hydrated DOM. — One content pipeline and no runtime data fetching.
- **RISK-005**: README, docs/*.md, and the site drift apart. — The site build compares nav targets, orphan files, CLI commands, and manifest commands; the package repo's docs check stays unchanged.
- **RISK-006**: Third-party fonts add licence, privacy, and layout risk. — System font stack only; no external font or CDN requests.
- **RISK-007**: The docs build breaks when the package repository moves files. — One expected-input list, fail fast naming the missing input and the resolved commit, and print the SHA in the footer and the deploy log.

## 13. Documentation shell

The approved design (specdrive.html) puts a product-grade shell around the prose: a sticky top bar, a reading-progress line, and one token system. The shell lives in `src/main.rs` as inline components and in `assets/app.css` as tokens, so the design ships without a module tree the single-crate app does not need.

- **Top bar** (inline `TopBar` in `src/main.rs`, modify): brand mark, a "Docs" chip, three section links (Learn to getting-started, Reference to workflow and reference, Operations to governance and guides) with the active section derived from the current route, the search trigger, the theme control, and GitHub/npm links. Keyboard order: brand, sections, search, theme, external links.
- **Reading progress** (inline `ReadingProgress` in `src/main.rs`, modify): a 2 px bar fixed above the top bar, width driven by `scrollY / (scrollHeight - innerHeight)`, `aria-hidden`, `pointer-events: none`, and frozen under `prefers-reduced-motion`.
- **Tokens** (`assets/app.css`, modify): the design's colour, radius, spacing, and type scale as custom properties with light and dark values, including the indigo accent and the 4.5:1 body-text contrast. No literal colours survive outside the token block.
- **Type**: Inter and JetBrains Mono self-hosted as woff2 subsets under `assets/fonts/` with `font-display: swap` and a system fallback, because NFR-014 forbids the Google Fonts request the prototype makes.

| Component | Action | Requirements |
|-----------|--------|--------------|
| top bar (inline `TopBar`, `src/main.rs`) | modify | FR-021, AC-036 |
| reading progress (inline `ReadingProgress`, `src/main.rs`) | modify | FR-021, AC-037 |
| `assets/app.css` token block | modify | FR-022, AC-038 |
| `assets/fonts/` | create | NFR-014, AC-048 |
| `assets/app.css` layout styles | modify | FR-021, FR-022 |

## 14. Content components

Page text stays in Markdown (NFR-015), so every design component is a directive `build.rs` recognises before Markdown parsing and renders as HTML. Unknown directives fall back to plain blocks and print a build warning (EC-011).

- **Callouts**: a blockquote whose first line is `[!NOTE]`, `[!PITFALL]`, `[!REFUSAL]`, or `[!RECAP]`. The marker is stripped, the body is rendered as normal Markdown, and the result carries `class="callout note|pitfall|refusal|recap"`, an icon, and `role="note"` (AC-039).
- **Disclosures**: `::: deepdive Title` / `::: challenge Question` blocks render as `<details class="deepdive|challenge">` with `<summary>` and an `open` attribute so the answer is visible without JavaScript (AC-040, EC-012).
- **Tab groups**: `::: tabs` with `:: tab <id>` sections renders a `role="tablist"` widget; arrow keys move the selection, each panel keeps its tabpanel role, and without JavaScript every panel renders inline in order (AC-041).
- **Lists and tables**: task-list checkboxes keep their state, and each table is wrapped in a scroll container whose header stays visible (AC-042).
- **Heading permalinks**: every heading gains an `h-anchor` control and a stable id; the TOC observes headings with `IntersectionObserver` to mark the current one and offers "Back to top" (AC-043).

Directive parsing lives in `build.rs` (modify) so no client-side Markdown parser ships; `assets/site.js` (modify) adds tab keyboard support and the TOC scroll spy; `src/main.rs` (modify) marks the active sidebar link with `aria-current` so the drawer and the rail agree.

## 15. Page footer and feedback

The footer (inline in `src/main.rs`, modify) keeps prev/next and adds a "Was this page helpful?" control whose answer is stored locally and, when the reader chooses, turned into a prefilled GitHub issue — no third-party script, no network call (AC-044). "Edit this page" and "Report an issue" resolve from the page's `sourcePath` to `github.com/kenule500/SpecDrive/blob/main/...`, so a reader lands on the exact file.

## 16. Code blocks and copy

`build.rs` wraps the highlighted output in `<figure class="code">` with a `<figcaption>` naming the language or block title and a copy control; `assets/site.js` (modify) copies with `navigator.clipboard.writeText` and an `execCommand` fallback, announces the result through an `aria-live` region, and never throws (AC-045, EC-013). The landing-page install chip (inline in `src/main.rs`, modify) copies its command in place (AC-046).

## 17. Security policy and first-party assets

The policy shipped today already allows `'unsafe-inline'` and `'unsafe-eval'` because the Dioxus interpreter needs them; NFR-012 turns that into a documented decision instead of an unexplained header. The README (modify) records each allowance and its reason, and the build fails if a page is missing the policy (AC-047). Fonts move in-repo (see §13), so a runtime scan of the rendered pages finds only same-origin requests (AC-048).

Phases: P1 content foundation, P2 app shell, P3 reading experience, P4 content authoring, P5 quality and delivery, P6 design parity. Each phase ends with a green site build and, when the change also touches this repository, `node .sdrive/scripts/validate-governance.js`.
