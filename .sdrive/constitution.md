# Project Constitution

> **Version:** 1.0.1  
> **Last Updated:** 2026-11-30  
> **Status:** Active  
> **Scope:** the `specdrive-cli` package and every surface this repository ships: the `sdrive` CLI, the local dashboard, the MCP server, agents, schemas, templates, docs, and the public documentation site.

This document is the single source of truth for all project standards, rules, and constraints. All AI agents and developers MUST adhere to these rules. Every rule records where it came from. Rules marked `assumption` are inferred and await confirmation.

## 1. Tech Stack & Architecture (CON-1xx)

- **CON-101:** The runtime is Node.js 18 or newer, `.nvmrc` pins the CI version, and the package ships CommonJS source with no build step. <!-- source: package.json engines; CONTRIBUTING.md §Setup -->
- **CON-102:** `src/index.js` MUST stay a thin wiring layer; reusable logic MUST live in `src/lib/`. <!-- source: CONTRIBUTING.md §Coding rules -->
- **CON-103:** All writes to `workflow-state.json`, `team.json`, `config.json`, and `audit-log.json` MUST go through `src/lib/state.js`; direct `fs.writeFileSync` on those files is forbidden. <!-- source: CONTRIBUTING.md §Coding rules -->
- **CON-104:** Subprocesses MUST run through `src/lib/execute.js` with argument arrays, never shell strings. <!-- source: CONTRIBUTING.md §Coding rules -->
- **CON-105:** Every new persisted artifact MUST have a JSON Schema in `schemas/` and MUST validate through `.sdrive/scripts/validate-governance.js`. <!-- source: schemas/*.json; .sdrive/scripts/validate-governance.js -->
- **CON-106:** The root directories are the source of truth and `.sdrive/` is an installed copy; after changing `agents/`, `commands/`, `dashboard/`, `mcp/`, `migrations/`, `schemas/`, `scripts/`, or `templates/`, `npm run dogfood` MUST be run. <!-- source: CONTRIBUTING.md §Repository layout -->
- **CON-107:** An auxiliary site or tool written in another language MUST live in its own repository, or in its own subdirectory when it is small, with its own toolchain manifest and MUST NOT be added to the npm `files` list or required by the CLI at runtime. <!-- source: user direction 2026-11-30; the docs site lives in specdrive-docs -->

## 2. Coding Standards (CON-2xx)

- **CON-201:** `npm run lint` MUST pass before a commit. <!-- source: package.json scripts -->
- **CON-202:** Tracked text files MUST satisfy `npm run encoding:check`. <!-- source: package.json scripts; scripts/check-encoding.js -->
- **CON-203:** User-facing errors and exit codes MUST go through `src/lib/output.js` and `src/lib/exit.js`, and documented exit codes MUST stay accurate in `docs/commands.md`. <!-- source: docs/commands.md §Exit codes -->
- **CON-204:** A new runtime dependency MUST be recorded in the owning feature's `plan.json` `dependencies[]` before it is installed; the runtime dependency set stays deliberately small. <!-- source: package.json dependencies; agents/02-specification.md -->
- **CON-205:** Every user-invocable command MUST have a permission rule in `commands/permissions.json`; `npm run permissions:check` enforces it. <!-- source: CONTRIBUTING.md §Coding rules -->
- **CON-206:** Every user-visible CLI command MUST appear in the README terminal table and in `docs/commands.md`; `npm run docs:check` enforces it. <!-- source: CONTRIBUTING.md §Coding rules -->

## 3. UI/UX Standards (CON-3xx)

- **CON-301:** Web surfaces MUST style through CSS custom properties and the existing theme mechanism, so light, dark, and system preference share one token set. <!-- source: dashboard/theme.js, dashboard/style.css -->
- **CON-302:** Every interactive control MUST be keyboard reachable with a visible focus indicator. <!-- source: assumption (not yet enforced by a test), to be confirmed -->
- **CON-303:** Animation and scrolling MUST respect `prefers-reduced-motion`. <!-- source: assumption, to be confirmed -->
- **CON-304:** Where a Content-Security-Policy forbids inline script, page bootstrapping MUST load an external script instead of an inline one. <!-- source: dashboard/index.html; dashboard/server.js CSP -->

## 4. Testing & Quality (CON-4xx)

- **CON-401:** The test framework is Node's built-in test runner (`node --test`), invoked through `scripts/run-tests.js`. <!-- source: package.json scripts; scripts/run-tests.js -->
- **CON-402:** Tests run with `npm test`; unit tests with `npm run test:unit`; end-to-end tests with `npm run test:e2e`. <!-- source: package.json scripts -->
- **CON-403:** Tests live under `test/`; end-to-end files sit directly in `test/` and start with `test-`. <!-- source: scripts/run-tests.js; test/ -->
- **CON-404:** Every acceptance criterion MUST have at least one test. <!-- source: SpecDrive -->
- **CON-405:** Test names MUST include the acceptance criterion ID they cover (for example `AC-001`). <!-- source: SpecDrive -->
- **CON-406:** Tests MUST be hermetic: build fixtures with `test/helpers/sandbox.js` and never write to the repository's `.sdrive/`. <!-- source: CONTRIBUTING.md §Tests -->
- **CON-407:** Tests MUST spawn the CLI with `spawnSync(process.execPath, [CLI, ...args])`, not a shell string. <!-- source: CONTRIBUTING.md §Tests -->
- **CON-408:** Every behaviour change in a gate, an archive rule, or a state writer MUST add a test. <!-- source: CONTRIBUTING.md §Tests -->

## 5. Security & Compliance (CON-5xx)

- **CON-501:** AI agents MUST NOT read, modify, or commit files containing secrets or private information. <!-- source: Universal Security Default -->
- **CON-502:** AI agents MUST treat `.env`, `.env.*`, `*.pem`, `*.key`, `credentials.json`, `config/secrets/*`, and `.git/config` as off-limits. <!-- source: Universal Security Default -->
- **CON-503:** AI agents MUST respect `.gitignore` patterns and treat ignored files as private. <!-- source: Universal Security Default -->
- **CON-504:** Environment configuration MUST be shown through `.env.example` only, never `.env` or `.env.local`. <!-- source: Universal Security Default -->
- **CON-505:** Real secrets, API keys, passwords, and tokens MUST NEVER be committed, including in tests and comments. <!-- source: Universal Security Default -->
- **CON-520:** Any HTTP surface MUST bind loopback by default and MUST warn when it binds another interface. <!-- source: dashboard/server.js -->
- **CON-521:** Any HTTP surface MUST send a `Content-Security-Policy` that forbids inline script and framing, plus `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`. <!-- source: dashboard/server.js; docs/development-improvements.md §Security -->
- **CON-522:** Markdown and other untrusted text MUST be escaped unless a sanitizer allow-list explicitly permits the markup. <!-- source: assumption derived from CON-521, to be confirmed -->

### Security Baseline (CON-51x)

Every feature that touches authentication, user input, or an HTTP surface MUST address each control below. `/sdrive:propose` expands the REQUIRED controls into requirements, dependencies, and tasks; `/sdrive:apply` builds them; `/sdrive:secure` audits them.

| ID | Control | Status | Rationale |
|----|---------|--------|-----------|
| CON-511 | Authentication | NOT APPLICABLE | The CLI is local and the dashboard serves a single local operator; there are no accounts to authenticate. |
| CON-512 | Authorization | NOT APPLICABLE | There is no multi-tenant data or role split at the HTTP surface; team roles are recorded in `team.json` for reporting, not access control. |
| CON-513 | Security Headers | REQUIRED | Every HTTP surface must carry a CSP; the static docs site must carry the same policy through a `meta` element because static hosts cannot set response headers. |
| CON-514 | Rate Limiting | NOT APPLICABLE | The dashboard binds loopback; it is not exposed to network clients. Revisit if remote dashboard access ships. |
| CON-515 | Input Validation | REQUIRED | CLI arguments, dashboard query parameters, docs routes, and the docs search query are all user input. |
| CON-516 | XSS Protection | REQUIRED | The dashboard and the docs site render Markdown that must never become executable markup. |
| CON-517 | CSRF Protection | NOT APPLICABLE | The dashboard exposes read-only endpoints and no cookie-authenticated mutations. |
| CON-518 | Environment Security | REQUIRED | Deploy credentials and any future tokens must come from environment or GitHub Actions secrets, never from committed files. |
| CON-519 | HTTPS / HSTS | REQUIRED | The published docs site is served over HTTPS only; no mixed content and no `http://` canonical links. |

## 6. Governance & Workflow (CON-6xx)

- **CON-601:** A feature MUST be specified before it is implemented: spec, plan, tasks, and traceability, with every non-withdrawn acceptance criterion linked to at least one task. <!-- source: agents/02-specification.md -->
- **CON-602:** Requirement, story, acceptance-criterion, and task IDs MUST NEVER be reused; new IDs continue from the highest existing ID. <!-- source: agents/02-specification.md, agents/13-update-propose.md -->
- **CON-603:** A released version folder is immutable; changing it means a new version created with `sdrive version:new <feature>`. <!-- source: agents/13-update-propose.md -->
- **CON-604:** Gates are approved by a human with `sdrive approve <feature> <gate>`, except gates explicitly delegated in `.sdrive/config.json`; `review` and `archive` always require the human. <!-- source: agents/02-specification.md; src/index.js -->
- **CON-607:** Every feature branch MUST start with `feature/`. <!-- source: agents/02-specification.md -->
- **CON-608:** The integration branch MUST be resolved (remote HEAD, then `main`/`master`/`trunk`/`develop`, then the current branch) and never assumed. <!-- source: agents/02-specification.md -->
- **CON-609:** A dirty working tree MUST be committed or stashed before a feature branch is created. <!-- source: agents/02-specification.md -->
- **CON-611:** One feature branch is one review unit; a shared branch merges only after every feature on it passes review. <!-- source: agents/02-specification.md -->
- **CON-612:** The branch a feature is based on is the branch it merges into. <!-- source: agents/02-specification.md -->
- **CON-613:** Test authoring and test execution belong to `/sdrive:test`; proposal tasks describe production code only. <!-- source: agents/02-specification.md -->
- **CON-614:** Descoped work MUST be recorded with `withdrawn`, `resolution`, or `deferred` plus a reason; it is never silently deleted. <!-- source: schemas/*.schema.json -->
- **CON-715:** `/sdrive:*` commands run from the chat and no agent may start another slash command on its own. <!-- source: agents/13-update-propose.md §next-action -->
- **CON-716:** Every reply MUST end with the next action, and the same step MUST be recorded with `sdrive next <feature> --write`. <!-- source: agents/13-update-propose.md §next-action -->

## 7. Documentation (CON-7xx)

- **CON-701:** Human documentation lives in `docs/*.md` at the repository root; `README.md` is the entry point and route map. <!-- source: CONTRIBUTING.md §Repository layout -->
- **CON-702:** Documentation changes MUST keep `npm run docs:check` green. <!-- source: CONTRIBUTING.md §Coding rules -->
- **CON-703:** A user-visible change MUST add a `CHANGELOG.md` entry as part of the release pull request, not the feature pull request. <!-- source: CONTRIBUTING.md §Release -->
- **CON-704:** Documented commands and flags MUST match the live CLI surface; examples are validated against the command list at build time. <!-- source: scripts/check-docs.js -->
- **CON-705:** A documentation site MUST render the repository's `docs/*.md` files as its source of truth instead of maintaining a second copy of the same text. <!-- source: assumption, to be confirmed -->

## Version & Changelog

| Version | Date | Change |
|---------|------|--------|
| 1.0.0 | 2026-11-30 | Initial constitution discovered from the repository; security baseline declared. |
| 1.0.1 | 2026-11-30 | CON-107 permits an auxiliary site in its own repository; the documentation site moves to `specdrive-docs`. |
