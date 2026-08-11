/**
 * Normalize a semver-ish string or git tag for comparison.
 * Strips optional leading "v" / "V" and surrounding whitespace.
 * Does not rewrite prerelease or build metadata.
 */
export function normalizeVersion(input: string): string {
  const trimmed = input.trim();
  if (trimmed.length === 0) {
    throw new Error("version string is empty");
  }
  return trimmed.replace(/^[vV]/, "");
}

/** True when both sides normalize to the same version string. */
export function versionsEqual(a: string, b: string): boolean {
  return normalizeVersion(a) === normalizeVersion(b);
}

/**
 * Extract a version-like token from a git ref or tag name.
 * Accepts "v1.2.3", "1.2.3", "refs/tags/v1.2.3".
 */
export function versionFromRef(ref: string): string {
  const trimmed = ref.trim();
  const withoutPrefix = trimmed.replace(/^refs\/tags\//, "");
  return normalizeVersion(withoutPrefix);
}
