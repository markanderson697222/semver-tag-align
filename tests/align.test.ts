import assert from "node:assert/strict";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { align } from "../src/align.js";
import {
  findMatchingHeading,
  findVersionHeadings,
} from "../src/changelog.js";
import { resolveTag } from "../src/git.js";
import {
  normalizeVersion,
  versionFromRef,
  versionsEqual,
} from "../src/version.js";
import { helpText, parseArgs, run } from "../src/cli.js";

const here = path.dirname(fileURLToPath(import.meta.url));
// Compiled to dist-tests/tests/*.js → package fixtures live two levels up.
const fixturesRoot = path.resolve(here, "..", "..", "fixtures");

describe("normalizeVersion / versionsEqual", () => {
  it("strips optional v-prefix case-insensitively", () => {
    assert.equal(normalizeVersion("v1.2.3"), "1.2.3");
    assert.equal(normalizeVersion("V1.2.3"), "1.2.3");
    assert.equal(normalizeVersion("1.2.3"), "1.2.3");
    assert.equal(versionsEqual("v1.2.3", "1.2.3"), true);
    assert.equal(versionsEqual("1.2.3", "1.2.4"), false);
  });

  it("parses refs/tags/ prefixes", () => {
    assert.equal(versionFromRef("refs/tags/v0.1.0"), "0.1.0");
    assert.equal(versionFromRef("refs/tags/0.1.0"), "0.1.0");
  });
});

describe("changelog headings", () => {
  it("finds Keep-a-Changelog style headings", () => {
    const md = `# Changelog
## [1.2.3] - 2024-01-01
### Added
- x
## v1.2.2
notes
`;
    const all = findVersionHeadings(md);
    assert.equal(all.length, 2);
    assert.equal(all[0]?.version, "1.2.3");
    assert.equal(all[1]?.version, "1.2.2");

    const hit = findMatchingHeading(md, "v1.2.3");
    assert.ok(hit);
    assert.equal(hit.line, 2);
  });
});

describe("resolveTag", () => {
  it("prefers explicit flag, then GITHUB_REF tags", () => {
    const flagged = resolveTag(process.cwd(), "v9.9.9", {});
    assert.equal(flagged.source, "flag");
    assert.equal(flagged.normalized, "9.9.9");

    const fromEnv = resolveTag(process.cwd(), undefined, {
      GITHUB_REF: "refs/tags/v3.1.4",
      GITHUB_REF_NAME: "v3.1.4",
    });
    assert.equal(fromEnv.source, "env");
    assert.equal(fromEnv.normalized, "3.1.4");
  });
});

describe("align fixtures", () => {
  it("passes when package, v-prefixed tag, and changelog agree", () => {
    const root = path.join(fixturesRoot, "aligned");
    const result = align({
      root,
      tag: "v1.2.3",
      requireChangelog: true,
      checkChangelog: true,
    });
    assert.equal(result.ok, true);
    assert.equal(result.package.version, "1.2.3");
    assert.equal(result.tag.normalized, "1.2.3");
    assert.ok(result.changelog?.found);
    assert.equal(
      result.checks.every((c) => c.status === "pass"),
      true,
    );
  });

  it("fails when package.json version mismatches the tag", () => {
    const root = path.join(fixturesRoot, "tag-mismatch");
    const result = align({
      root,
      tag: "v1.9.9",
      requireChangelog: false,
      checkChangelog: true,
    });
    assert.equal(result.ok, false);
    const tagCheck = result.checks.find((c) => c.id === "version-tag");
    assert.equal(tagCheck?.status, "fail");
  });

  it("fails when CHANGELOG lacks a matching ## version heading", () => {
    const root = path.join(fixturesRoot, "changelog-missing");
    const result = align({
      root,
      tag: "0.4.0",
      requireChangelog: true,
      checkChangelog: true,
    });
    assert.equal(result.ok, false);
    const cl = result.checks.find((c) => c.id === "changelog-heading");
    assert.equal(cl?.status, "fail");
  });

  it("can skip changelog checks with checkChangelog=false", () => {
    const root = path.join(fixturesRoot, "changelog-missing");
    const result = align({
      root,
      tag: "v0.4.0",
      requireChangelog: false,
      checkChangelog: false,
    });
    assert.equal(result.ok, true);
    const cl = result.checks.find((c) => c.id === "changelog-heading");
    assert.equal(cl?.status, "skip");
  });
});

describe("cli", () => {
  it("parseArgs and helpText cover core flags", () => {
    const opts = parseArgs([
      "--root",
      fixturesRoot,
      "--tag",
      "v1.0.0",
      "--require-changelog",
      "--json",
    ]);
    assert.equal(opts.tag, "v1.0.0");
    assert.equal(opts.requireChangelog, true);
    assert.equal(opts.json, true);
    assert.match(helpText(), /--tag/);
  });

  it("run succeeds on aligned fixture and fails on mismatch", () => {
    const aligned = path.join(fixturesRoot, "aligned");
    const mismatch = path.join(fixturesRoot, "tag-mismatch");

    const passCode = run(["--root", aligned, "--tag", "v1.2.3", "--json"]);
    assert.equal(passCode, 0);

    const failCode = run(["--root", mismatch, "--tag", "v1.9.9"]);
    assert.equal(failCode, 1);

    const helpCode = run(["--help"]);
    assert.equal(helpCode, 0);
  });
});
