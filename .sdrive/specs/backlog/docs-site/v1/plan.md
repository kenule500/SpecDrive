# Dioxus Documentation Site for SpecDrive — Technical Plan

## 1. Architecture and stack

A static, pre-rendered documentation site built with Dioxus 0.7 and its first-party router, living in its own repository (../SpecDrive-docs) beside the Node CLI package. A build-time Rust pipeline reads the navigation manifest, pulls Markdown from content/ (pages written here) and docs/ (the package repository's canonical docs) through a resolved SpecDrive checkout, and emits one HTML document per route plus a JSON search index, a sitemap, and a generated Rust content module. The app hydrates on the client for search, theme switching, the mobile drawer, copy buttons, and scroll-spy. Nothing is fetched at runtime and no server is required.

```text
specdrive-docs/                  # standalone repository, no npm package
├── Cargo.toml            # dioxus 0.7 (router, fullstack), pulldown-cmark, syntect, serde, walkdir
├── Dioxus.toml           # app name SpecDrive Docs, out_dir dist
├── rust-toolchain.toml   # pinned stable toolchain
├── Cargo.lock
├── build.rs              # reference checkout -> Markdown -> HTML, TOC, search, coverage
├── nav.json              # sections -> pages -> sources (content/ or checkout docs/)
├── assets/               # tokens.css, prose.css, app.css, theme-boot.js, logo.png
├── content/              # pages written here (quickstart walkthrough, FAQ)
└── src/
    ├── main.rs           # Router, routes, ServeConfig SSG
    ├── components/       # shell, sidebar, toc, search, code, breadcrumbs
    ├── search.rs         # index model, ranking, query normalisation
    └── theme.rs          # theme resolution and persistence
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
- Theme: `theme-boot.js` sets the class before paint from localStorage; toggle offers light/dark/system (FR-010).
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

Build time: resolve SDRIVE_SRC -> verify inputs -> nav.json -> resolve sources in content/ and the checkout -> parse frontmatter and Markdown -> escape raw HTML -> pulldown-cmark HTML -> heading slugs and TOC -> syntect highlighting -> page records, search documents, sitemap -> generated Rust module and static HTML routes. Runtime: initial HTML is served and hydrated; the client resolves the theme from localStorage before paint, wires search, copy, drawer, and scroll-spy, and never fetches content.

- **DocPage** (create): slug:string, title:string, description:string, section:string, sourcePath:string, bodyHtml:string, headings:TocEntry[], order:number
- **TocEntry** (create): anchor:string, text:string, level:number
- **NavSection** (create): id:string, title:string, order:number, items:NavItem[]
- **NavItem** (create): title:string, slug:string, source:string, description:string
- **SearchDoc** (create): slug:string, title:string, section:string, body:string, headings:string[]
- **SiteMeta** (create): docsVersion:string, sourceCommit:string, generatedAt:string, basePath:string
- **SourceCheckout** (create): resolvedPath:string, commit:string, packageVersion:string

## 11. Dependencies

| Dependency | Type | Action | Notes |
|------------|------|--------|-------|
| `dioxus` | library | add | 0.7.x, features: router, fullstack for SSG; pinned in Cargo.toml. skill: dioxus |
| `dioxus-cli (dx)` | library | add | Build/serve tooling, installed in CI and pinned to the Dioxus version. skill: dioxus-cli |
| `pulldown-cmark` | library | add | Build-time Markdown to HTML; raw HTML escaped by policy. |
| `syntect` | library | add | Build-time syntax highlighting, no client-side highlighter. |
| `serde` | library | add | Nav manifest and generated content deserialisation. |
| `serde_json` | library | add | Nav manifest, search index, and package.json version read. |
| `walkdir` | library | add | Content discovery during the build. |
| `web-sys` | library | add | localStorage for the theme choice and scrollIntoView for anchors. |
| `GitHub Pages` | external | add | Static host via Actions deploy-pages; HTTPS enforced. |
| `SpecDrive reference checkout` | internal | add | docs/*.md, README.md, commands/manifest.json, src/index.js, package.json, logo.png read at build time; SDRIVE_SRC selects it. |
| `logo.png (existing)` | internal | add | Copied once into the docs repository as a brand asset; page text is never copied. |

## 12. Risks and sequencing

- **RISK-001**: Dioxus 0.7 APIs move between releases. — Pin exact versions, isolate router and SSG usage in T2.1, upgrade deliberately.
- **RISK-002**: The WASM payload grows past the budget. — Build-time rendering so content works before hydration; trim features and enforce the payload budget in T5.4.
- **RISK-003**: A second toolchain slows CI. — Cache cargo and dx, and run the docs job only when docs paths change.
- **RISK-004**: Prerendered HTML disagrees with the hydrated DOM. — One content pipeline and no runtime data fetching.
- **RISK-005**: README, docs/*.md, and the site drift apart. — The site build compares nav targets, orphan files, CLI commands, and manifest commands; the package repo's docs check stays unchanged.
- **RISK-006**: Third-party fonts add licence, privacy, and layout risk. — System font stack only; no external font or CDN requests.
- **RISK-007**: The docs build breaks when the package repository moves files. — One expected-input list, fail fast naming the missing input and the resolved commit, and print the SHA in the footer and the deploy log.

Phases: P1 content foundation, P2 app shell, P3 reading experience, P4 content authoring, P5 quality and delivery. Each phase ends with a green site build and, when the change also touches this repository, `node .sdrive/scripts/validate-governance.js`.