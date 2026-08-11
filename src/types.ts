/** Shared result types for semver-tag-align. */

export interface AlignOptions {
  /** Directory containing package.json (and usually CHANGELOG.md). */
  root: string;
  /** Absolute or relative path to package.json. Defaults to root/package.json. */
  packagePath?: string;
  /** Tag to compare (e.g. v1.2.3). If omitted, resolved from env/git. */
  tag?: string;
  /** Path to CHANGELOG. Defaults to root/CHANGELOG.md when checkChangelog is true. */
  changelogPath?: string;
  /** When true, require a matching ## version heading in the changelog. */
  requireChangelog: boolean;
  /** When false, skip changelog checks entirely. Default true if file exists. */
  checkChangelog: boolean;
}

export interface PackageInfo {
  path: string;
  name: string;
  version: string;
}

export interface TagInfo {
  raw: string;
  normalized: string;
  source: "flag" | "env" | "git";
}

export interface ChangelogInfo {
  path: string;
  found: boolean;
  heading?: string;
  line?: number;
}

export type CheckStatus = "pass" | "fail" | "skip";

export interface CheckResult {
  id: "version-tag" | "changelog-heading";
  status: CheckStatus;
  message: string;
}

export interface AlignResult {
  ok: boolean;
  package: PackageInfo;
  tag: TagInfo;
  changelog?: ChangelogInfo;
  checks: CheckResult[];
}
