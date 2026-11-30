# Dioxus Documentation Site for SpecDrive — Technical Plan

## 1. Architecture and stack

A static, pre-rendered documentation site built with Dioxus 0.7 and its first-party router, living in docs-site/ next to the Node CLI. A build-time Rust pipeline reads the navigation manifest, loads Markdown from docs/ (canonical repository docs) and docs-site/content/ (new guides), and emits one HTML document per route plus a JSON search index, a sitemap, and a generated Rust content module. The app hydrates on the client for search, theme switching, the mobile drawer, copy buttons, and scroll-spy. Nothing is fetched at runtime and no server is required.

```text
docs-site/
├── Cargo.toml            # dioxus 0.7 (router, fullstack), pulldown-cmark, syntect, serde, walkdir
├── Dioxus.toml           # app name SpecDrive Docs, out_dir dist, base path /SpecDrive
├── rust-toolchain.toml   # pinned stable toolchain
├── Cargo.lock
├── build.rs              # Markdown -> HTML, TOC, search index, sitemap, generated module
├── nav.json              # sections -> pages -> sources
├── assets/               # tokens.css, prose.css, app.css, theme-boot.js, logo.png
├── content/              # new guides (quickstart, troubleshooting, FAQ)
└── src/
    ├── main.rs           # Router, routes, ServeConfig SSG
    ├── components/       # shell, sidebar, toc, search, code, breadcrumbs
    ├── search.rs         # index model, ranking, query normalisation
    └── theme.rs          # theme resolution and persistence
```

Anti-redundancy: the existing `docs/*.md`, `README.md`, and `logo.png` are reused in place, and `scripts/check-docs.js` is extended rather than duplicated. Nothing in `docs-site/` re-implements the CLI or copies page text.

## 2. App shell and routing

Routes: `/` (landing), `/docs/:section/:slug` (page), and a catch-all 404 emitted as `404.html`. The layout owns the sticky header, sidebar, prose column, TOC, and footer. SSG uses the fullstack incremental renderer with a `static_routes` server function so every route is prerendered into `dist/` (FR-001, FR-014, FR-018).

| Route | Content | Requirements |
|-------|---------|--------------|
| `/` | Landing: value proposition, install command, pipeline, entry cards | FR-004 |
| `/docs/:section/:slug` | One Markdown page with sidebar, TOC, breadcrumbs, prev/next | FR-003, FR-016 |
| `*` | 404 with search prompt and recovery links | FR-014 |

## 3. Content pipeline

`build.rs` is the only place that turns Markdown into site content:

1. Read `nav.json`; reject duplicate slugs, unknown sections, and entries whose source is missing (AC-017).
2. Read each source; optional frontmatter (`title`, `description`, `order`) overrides nav metadata.
3. Render with `pulldown-cmark`, escaping raw HTML and `on*` attributes (FR-019).
4. Derive heading slugs and the per-page TOC, including duplicate-heading suffixes.
5. Highlight fenced code with `syntect`, falling back to escaped plain text for unknown languages (FR-009).
6. Emit page records, the search documents, `sitemap.xml`, and a generated `content()` module consumed by the app.

Failures are hard errors with file and line, so CI never publishes a partially built site (EC-002, EC-003, EC-009).

## 4. Rendering and code blocks

Server-rendered HTML is the source of truth: no client-side Markdown parser ships in the WASM bundle. Code blocks keep the exact source in `data-code` for copying; highlighting is spans, not innerHTML from user content. Unknown languages render escaped text (AC-010).

## 5. Search, theme, responsive

- Search: build-time documents (slug, title, section, body, headings) and an in-memory ranker; modal opened by Ctrl/Cmd+K, focus-trapped, arrow/enter navigation, no-results state (FR-008, NFR-002).
- Theme: `theme-boot.js` sets the class before paint from localStorage; toggle offers light/dark/system (FR-010).
- Responsive: sidebar becomes a labelled drawer under 768 px with focus return; content column caps at ~72ch (FR-011).
- Scroll-spy uses IntersectionObserver; reduced-motion disables smooth scrolling (FR-012).

## 6. Content authoring

New pages are Markdown under `docs-site/content/`; existing repository docs are referenced directly from `docs/`. The plan's page inventory:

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

One workflow builds the site and deploys it: pinned Rust + `dx`, cargo and `dx` caches, `npm run docs:check`, the SSG build, a payload-budget check, then `upload-pages-artifact` and `deploy-pages` on `main` (FR-015, NFR-006).

## 9. Drift checks and single source

`scripts/check-docs.js` grows three checks that mirror existing ones:

- every nav entry resolves to an existing file;
- every `docs/*.md` is referenced by the nav (no orphan documentation);
- every CLI command from `src/index.js` and every manifest slash command has a reference page.

The check runs in the normal `npm run ci` path and again in the Pages workflow, so a missing page fails the build instead of shipping silently (FR-017).

## 10. Data model and flow

Build time: nav.json -> resolve sources -> parse frontmatter and Markdown -> escape raw HTML -> pulldown-cmark HTML -> heading slugs and TOC -> syntect highlighting -> page records, search documents, sitemap -> generated Rust module and static HTML routes. Runtime: initial HTML is served and hydrated; the client resolves the theme from localStorage before paint, wires search, copy, drawer, and scroll-spy, and never fetches content.

- **DocPage** (create): slug:string, title:string, description:string, section:string, sourcePath:string, bodyHtml:string, headings:TocEntry[], order:number
- **TocEntry** (create): anchor:string, text:string, level:number
- **NavSection** (create): id:string, title:string, order:number, items:NavItem[]
- **NavItem** (create): title:string, slug:string, source:string, description:string
- **SearchDoc** (create): slug:string, title:string, section:string, body:string, headings:string[]
- **SiteMeta** (create): docsVersion:string, generatedAt:string, basePath:string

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
| `docs/*.md (existing)` | internal | no_change | Reused as canonical page sources, no copies. |
| `logo.png (existing)` | internal | no_change | Site mark, bundled with asset!. |

## 12. Risks and sequencing

- **RISK-001**: Dioxus 0.7 APIs move between releases. — Pin exact versions, isolate router and SSG usage in T2.1, upgrade deliberately.
- **RISK-002**: The WASM payload grows past the budget. — Build-time rendering so content works before hydration; trim features and enforce the payload budget in T5.4.
- **RISK-003**: A second toolchain slows CI. — Cache cargo and dx, and run the docs job only when docs paths change.
- **RISK-004**: Prerendered HTML disagrees with the hydrated DOM. — One content pipeline and no runtime data fetching.
- **RISK-005**: README, docs/*.md, and the site drift apart. — Extend docs:check to compare nav, files, CLI commands, and manifest commands; fail CI.
- **RISK-006**: Third-party fonts add licence, privacy, and layout risk. — System font stack only; no external font or CDN requests.

Phases: P1 content foundation, P2 app shell, P3 reading experience, P4 content authoring, P5 quality and delivery. Each phase ends with `sdrive verify docs-site` and `node .sdrive/scripts/validate-governance.js`.
