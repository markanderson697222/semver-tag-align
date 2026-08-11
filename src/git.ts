import { execFileSync } from "node:child_process";
import type { TagInfo } from "./types.js";
import { versionFromRef } from "./version.js";

function tryGitDescribe(cwd: string): string | undefined {
  try {
    const out = execFileSync(
      "git",
      ["describe", "--tags", "--exact-match", "HEAD"],
      {
        cwd,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        windowsHide: true,
      },
    );
    const tag = out.trim();
    return tag.length > 0 ? tag : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Resolve the release tag from (in order):
 * 1. explicit --tag / options.tag
 * 2. GITHUB_REF_NAME when GITHUB_REF starts with refs/tags/
 * 3. GITHUB_REF when it is refs/tags/...
 * 4. git describe --tags --exact-match HEAD
 */
export function resolveTag(
  root: string,
  explicit?: string,
  env: NodeJS.ProcessEnv = process.env,
): TagInfo {
  if (explicit && explicit.trim().length > 0) {
    const raw = explicit.trim();
    return {
      raw,
      normalized: versionFromRef(raw),
      source: "flag",
    };
  }

  const githubRef = env.GITHUB_REF ?? "";
  if (githubRef.startsWith("refs/tags/")) {
    const name = env.GITHUB_REF_NAME?.trim() || githubRef.slice("refs/tags/".length);
    return {
      raw: name,
      normalized: versionFromRef(name),
      source: "env",
    };
  }

  const described = tryGitDescribe(root);
  if (described) {
    return {
      raw: described,
      normalized: versionFromRef(described),
      source: "git",
    };
  }

  throw new Error(
    "Could not resolve a release tag. Pass --tag, set GITHUB_REF to refs/tags/..., or tag HEAD with an exact match.",
  );
}
