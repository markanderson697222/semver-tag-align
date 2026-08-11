# semver-tag-align

Maintainer tooling for npm library authors who cut releases with git tags: it fails CI when `package.json` `"version"` drifts from the release tag (optional `v` prefix allowed) or when your Keep-a-Changelog-style `CHANGELOG.md` is missing a matching `##` version heading — a thinner, deterministic alternative to full release-please / semantic-release pipelines when you only need this alignment gate.

## 60-second quickstart

### bash

```bash
# from the repository root
npm install
npm test
node dist/cli.js --help
node dist/cli.js --root fixtures/aligned --tag v1.2.3 --require-changelog
```

### PowerShell

```powershell
# from the repository root
npm install
npm test
node dist\cli.js --help
node dist\cli.js --root fixtures\aligned --tag v1.2.3 --require-changelog
```

Expected aligned fixture output includes `PASS` and both `version-tag` / `changelog-heading` checks OK.

## Install

```bash
npm install --save-dev semver-tag-align
# or run from this package directory after npm install
```

## CLI

```text
semver-tag-align [options] [root]

  -r, --root <dir>         Package root (default: cwd)
  -p, --package <path>     Path to package.json
  -t, --tag <tag>          Release tag (v-prefix ok). Else GITHUB_REF / git describe
  -c, --changelog <path>   CHANGELOG path (default: <root>/CHANGELOG.md)
      --require-changelog  Fail when CHANGELOG missing or no matching ## version
      --no-changelog       Skip CHANGELOG heading checks
      --json               Machine-readable result
  -h, --help
  -V, --version
```

Tag resolution order: `--tag` → `GITHUB_REF` / `GITHUB_REF_NAME` on tag pushes → `git describe --tags --exact-match HEAD`.

## GitHub Action

```yaml
- uses: ./   # or your org/semver-tag-align@v0.1.0 after publish
  with:
    root: ${{ github.workspace }}
    # tag: defaults to GITHUB_REF_NAME on refs/tags/*
    require_changelog: "true"
```

### Action inputs

| Input | Default | Description |
| --- | --- | --- |
| `root` | `github.workspace` | Package root |
| `tag` | `""` (env/git) | Explicit tag; `v` prefix OK |
| `changelog` | `""` (`CHANGELOG.md`) | Changelog path |
| `require_changelog` | `"false"` | Fail if changelog missing/mismatched |
| `no_changelog` | `"false"` | Skip changelog checks |

## Library API

```ts
import { align, normalizeVersion, versionsEqual } from "semver-tag-align";

const result = align({
  root: process.cwd(),
  tag: "v1.2.3",
  requireChangelog: true,
  checkChangelog: true,
});
```

## Fixtures

| Fixture | Proves |
| --- | --- |
| `fixtures/aligned` | `1.2.3` + tag `v1.2.3` + `## [1.2.3]` → PASS |
| `fixtures/tag-mismatch` | package `2.0.0` vs tag `v1.9.9` → FAIL |
| `fixtures/changelog-missing` | tag matches but no `## 0.4.0` heading → FAIL |

## v0.2 limitations (honest)

- Does not validate full SemVer grammar (e.g. no range operators); compares normalized strings after stripping a leading `v`.
- Does not parse `CHANGELOG` formats beyond markdown version headings (`##` / `#` with optional brackets).
- Does not create tags, bump versions, or publish — alignment check only.
- Monorepo / multiple `package.json` workspaces need one invocation per package (no workspace graph walker yet).

## License

MIT
