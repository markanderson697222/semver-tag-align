import fs from "node:fs";
import path from "node:path";
import { readChangelogInfo } from "./changelog.js";
import { resolveTag } from "./git.js";
import type {
  AlignOptions,
  AlignResult,
  CheckResult,
  PackageInfo,
} from "./types.js";
import { normalizeVersion, versionsEqual } from "./version.js";

function readPackage(packagePath: string): PackageInfo {
  const resolved = path.resolve(packagePath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`package.json not found: ${resolved}`);
  }

  const raw = fs.readFileSync(resolved, "utf8");
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid JSON in ${resolved}: ${message}`);
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error(`Invalid package.json object: ${resolved}`);
  }

  const record = parsed as Record<string, unknown>;
  const name = typeof record.name === "string" ? record.name : "(unnamed)";
  if (typeof record.version !== "string" || record.version.trim() === "") {
    throw new Error(`package.json missing non-empty "version": ${resolved}`);
  }

  return {
    path: resolved,
    name,
    version: normalizeVersion(record.version),
  };
}

function defaultChangelogPath(root: string, override?: string): string {
  if (override) {
    return path.resolve(override);
  }
  return path.resolve(root, "CHANGELOG.md");
}

/**
 * Align package.json version with a release tag and optionally CHANGELOG.
 */
export function align(options: AlignOptions): AlignResult {
  const root = path.resolve(options.root);
  const packagePath = options.packagePath
    ? path.resolve(options.packagePath)
    : path.join(root, "package.json");

  const pkg = readPackage(packagePath);
  const tag = resolveTag(root, options.tag);

  const checks: CheckResult[] = [];

  const tagMatch = versionsEqual(pkg.version, tag.normalized);
  checks.push({
    id: "version-tag",
    status: tagMatch ? "pass" : "fail",
    message: tagMatch
      ? `package.json version ${pkg.version} matches tag ${tag.raw} (normalized ${tag.normalized})`
      : `package.json version ${pkg.version} does not match tag ${tag.raw} (normalized ${tag.normalized})`,
  });

  let changelog = undefined as AlignResult["changelog"];

  if (!options.checkChangelog) {
    checks.push({
      id: "changelog-heading",
      status: "skip",
      message: "CHANGELOG check skipped (--no-changelog)",
    });
  } else {
    const changelogPath = defaultChangelogPath(root, options.changelogPath);
    changelog = readChangelogInfo(changelogPath, pkg.version);
    const exists = fs.existsSync(changelogPath);

    if (!exists) {
      checks.push({
        id: "changelog-heading",
        status: options.requireChangelog ? "fail" : "skip",
        message: options.requireChangelog
          ? `CHANGELOG not found at ${changelogPath}`
          : `CHANGELOG not found at ${changelogPath}; skipped (not required)`,
      });
    } else if (!changelog.found) {
      checks.push({
        id: "changelog-heading",
        status: "fail",
        message: `No ## heading matching version ${pkg.version} in ${changelogPath}`,
      });
    } else {
      checks.push({
        id: "changelog-heading",
        status: "pass",
        message: `Found changelog heading at line ${changelog.line}: ${changelog.heading}`,
      });
    }
  }

  const ok = checks.every((c) => c.status === "pass" || c.status === "skip");

  return {
    ok,
    package: pkg,
    tag,
    changelog,
    checks,
  };
}

export function formatReport(result: AlignResult): string {
  const lines: string[] = [
    `semver-tag-align: ${result.ok ? "PASS" : "FAIL"}`,
    `  package: ${result.package.name}@${result.package.version}`,
    `  tag: ${result.tag.raw} (normalized ${result.tag.normalized}, source ${result.tag.source})`,
  ];

  for (const check of result.checks) {
    const mark =
      check.status === "pass" ? "OK" : check.status === "skip" ? "SKIP" : "FAIL";
    lines.push(`  [${mark}] ${check.id}: ${check.message}`);
  }

  return lines.join("\n");
}
