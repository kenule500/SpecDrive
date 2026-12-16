# Releasing SpecDrive

`specdrive-cli` is published to npm with **Trusted Publishing (OIDC)** from GitHub
Actions. There is no npm write token to create, store, rotate, or leak, and no
release can go live without a maintainer approving it with 2FA.

## Release flow

1. Bump the version, without letting npm create the tag yet:

   ```bash
   npm version patch|minor|major --no-git-tag-version
   ```

   `patch` is a fix, `minor` is new behavior, and `major` is a breaking change to a
   public contract (see [Versioning](#versioning)). The command updates
   `package.json` and `package-lock.json` together and creates no commit or tag.

2. Commit it:

   ```bash
   git add -A
   git commit -m "chore: release vX.Y.Z"
   ```

3. Tag it and push both:

   ```bash
   git tag vX.Y.Z
   git push origin main
   git push origin vX.Y.Z
   ```

4. `.github/workflows/publish.yml` takes over and **stages** the version. It is not
   live yet. The workflow runs `npm ci` and `npm run ci` first, so a broken test,
   syntax error, encoding issue, or docs/registry drift blocks the release before
   npm sees it.

5. Approve the staged version with 2FA to publish it:

   ```bash
   npm stage list specdrive-cli     # note the stage id
   npm stage approve <stage-id>     # prompts for your 2FA code
   ```

   Or approve it in the browser: npmjs.com → `specdrive-cli` → **Staged Packages**
   → **Approve**.

The workflow refuses to publish if the tag and the `package.json` version
disagree, and it prints the exact tarball contents first so you can see what is
about to ship.

## Versioning

`specdrive-cli` follows SemVer from 1.0.0. These are the public contracts:

- CLI command names and flags
- `--json` payloads and the stable exit codes `0`–`9`
- the `.sdrive/` directory layout
- the governance JSON schemas in `schemas/`
- the MCP tool names and payloads

A breaking change to any of them requires a **major** release and a migration path.
New behavior is a **minor**; a fix is a **patch**.

### Prereleases

A prerelease version (`1.1.0-next.2`) must never become `latest`. npm enforces part
of this itself: it **refuses to stage a prerelease at all** without an explicit tag,
failing with

```text
npm error You must specify a tag using --tag when publishing a prerelease version.
```

The publish workflow therefore derives the dist-tag from the version — a version
containing a `-` goes to `staging`, anything else goes to `latest`:

```bash
case "$PKG_VERSION" in
  *-*) DIST_TAG="staging" ;;
  *)   DIST_TAG="latest" ;;
esac
npm stage publish --tag "$DIST_TAG"
```

Keep the stable release on `latest`; install prereleases explicitly with
`npm i -g specdrive-cli@staging`.

## One-time setup

On npmjs.com → **Packages** → `specdrive-cli` → **Settings** → **Trusted
publishing** → *Add trusted publisher* → **GitHub Actions**:

| Field | Value |
| --- | --- |
| Organization or user | `kenule500` |
| Repository | `SpecDrive` |
| Workflow filename | `publish.yml` |
| Environment name | *(leave blank)* |

Enter **only the filename** — not `.github/workflows/publish.yml`. Every field is
case-sensitive and must match exactly, but npm does not validate them when you
save; a mismatch only shows up as `ENEEDAUTH` at publish time.

### The release gate

Approval happens in **npm's staging queue**, not in GitHub. The publish job runs
`npm stage publish`, which lands the version in a staging area instead of
publishing it. A maintainer then approves it with 2FA, and only then does it
become public. Nothing reaches the registry without that approval.

This is deliberate. A GitHub environment would be the more natural place for the
gate, but GitHub restricts them to **public repositories on the Free plan**:

> Users with GitHub Free plans can only configure environments for public
> repositories. … you will not be able to configure any environments.

This repository is private, so an `environment:` entry would auto-create an
environment with **no protection rules** and the gate would silently do nothing —
worse than no gate, because it looks like one. npm's stage-only mode gives the
same guarantee with no plan requirement.

See [Switching the gate to a GitHub environment later](#switching-the-gate-to-a-github-environment-later)
if that changes.

### Allowed actions: leave direct publishing OFF

A trusted publisher connection **cannot be edited after creation** — changing it
means deleting and re-creating it. `npm stage publish` is always permitted; the
choice is whether direct `npm publish` is also permitted.

**Do not enable "Allow `npm publish`".** That permission *is* the gate. Without
it the workflow can only stage, and every release waits for your 2FA approval.
With it, CI could publish unattended and the gate would mean nothing.

Set the **Environment name** field to **blank** as well — staging is the gate, so
there is no GitHub environment to name. (If the workflow ever declares an
`environment:`, the two must match exactly or publishing fails with
`ENEEDAUTH`.)

## Recommended hardening

Once trusted publishing is confirmed working, disable token-based publishing
entirely:

**Package Settings → Publishing access → "Require two-factor authentication and
disallow tokens" → Update Package Settings.**

This affects only traditional tokens; trusted publishers keep working. It removes
the bypass-2FA token class that npm is currently retiring (account changes
Aug 2026, direct publishing Jan 2027) and means no long-lived write credential
exists anywhere.

## Publishing by hand (fallback)

If you ever need to publish from a local machine, do it with an OTP so npm gets
the 2FA proof-of-presence up front:

```bash
npm publish --otp=<6-digit-code>
```

Without the OTP, a **bypass-2FA** token does not fail — it does something more
confusing: npm returns `PUT 202`, reports success, exits 0, and the version is not
actually on the registry yet. An immediate retry then fails with:

```text
E409 Cannot publish over previously staged version "X.Y.Z"
```

Give it a few minutes and it appears. `--otp` avoids the whole detour.

## Provenance

Every OIDC publish carries an npm attestation and an SLSA build-provenance
statement, and npmjs.com shows the tick badge next to any version that has one.
Releases before 1.1.2 were published with an npm token, which attaches no
attestation, so 1.1.2 was the first version to show the badge.

The source repository can stay private. The attestation only pins the workflow
run that built the tarball (`actions/runs/<id>`), so anyone can verify that a
release came from `.github/workflows/publish.yml` at tag `vX.Y.Z`. It does not
reveal the repository contents. To check it yourself:

```bash
npm audit signatures
```

## Switching the gate to a GitHub environment later

If the repository moves to GitHub Pro, or becomes public, you can move the gate
from npm's staging queue into GitHub:

1. Create an environment named `npm-publish` with **Required reviewers** set to
   yourself
2. Add `environment: npm-publish` to the `publish` job in the workflow
3. Change the final step from `npm stage publish` back to
   `npm publish --access public`
4. Delete and re-create the trusted publisher connection — this time allowing
   direct `npm publish` and setting *Environment name* to `npm-publish`

Do **not** enable **Prevent self-review** while you are the only reviewer: it
would stop you approving your own releases and deadlock every publish.
