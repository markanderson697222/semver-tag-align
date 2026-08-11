import fs from "node:fs";
import path from "node:path";
import type { ChangelogInfo } from "./types.js";
import { normalizeVersion } from "./version.js";

/**
 * Match Keep-a-Changelog / common release headings:
 *   ## 1.2.3
 *   ## v1.2.3
 *   ## [1.2.3]
 *   ## [v1.2.3] - 2024-01-15
 *   ## [1.2.3] - 2024-01-15
 */
const HEADING_RE =
  /^#{1,6}\s+\[?[vV]?(\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]*)?)\]?(?:\s|$|[-—–])/;

export interface HeadingMatch {
  version: string;
  heading: string;
  line: number;
}

/** Parse markdown headings that look like release version sections. */
export function findVersionHeadings(markdown: string): HeadingMatch[] {
  const lines = markdown.split(/\r?\n/);
  const matches: HeadingMatch[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? "";
    const m = HEADING_RE.exec(line);
    if (!m || !m[1]) {
      continue;
    }
    matches.push({
      version: normalizeVersion(m[1]),
      heading: line.trim(),
      line: i + 1,
    });
  }

  return matches;
}

/** Locate a heading whose version matches `version` (v-prefix insensitive). */
export function findMatchingHeading(
  markdown: string,
  version: string,
): HeadingMatch | undefined {
  const want = normalizeVersion(version);
  return findVersionHeadings(markdown).find((h) => h.version === want);
}

export function readChangelogInfo(
  changelogPath: string,
  version: string,
): ChangelogInfo {
  const resolved = path.resolve(changelogPath);
  if (!fs.existsSync(resolved)) {
    return { path: resolved, found: false };
  }

  const text = fs.readFileSync(resolved, "utf8");
  const match = findMatchingHeading(text, version);
  if (!match) {
    return { path: resolved, found: false };
  }

  return {
    path: resolved,
    found: true,
    heading: match.heading,
    line: match.line,
  };
}
