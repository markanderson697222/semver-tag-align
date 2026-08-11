#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { align, formatReport } from "./align.js";

export interface CliOptions {
  root: string;
  packagePath?: string;
  tag?: string;
  changelogPath?: string;
  requireChangelog: boolean;
  checkChangelog: boolean;
  json: boolean;
  help: boolean;
  version: boolean;
}

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    root: process.cwd(),
    requireChangelog: false,
    checkChangelog: true,
    json: false,
    help: false,
    version: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      options.help = true;
      continue;
    }
    if (arg === "--version" || arg === "-V") {
      options.version = true;
      continue;
    }
    if (arg === "--json") {
      options.json = true;
      continue;
    }
    if (arg === "--require-changelog") {
      options.requireChangelog = true;
      continue;
    }
    if (arg === "--no-changelog") {
      options.checkChangelog = false;
      continue;
    }
    if (arg === "--root" || arg === "-r") {
      const value = argv[++i];
      if (!value) {
        throw new Error(`${arg} requires a directory path`);
      }
      options.root = path.resolve(value);
      continue;
    }
    if (arg === "--package" || arg === "-p") {
      const value = argv[++i];
      if (!value) {
        throw new Error(`${arg} requires a file path`);
      }
      options.packagePath = path.resolve(value);
      continue;
    }
    if (arg === "--tag" || arg === "-t") {
      const value = argv[++i];
      if (!value) {
        throw new Error(`${arg} requires a tag name`);
      }
      options.tag = value;
      continue;
    }
    if (arg === "--changelog" || arg === "-c") {
      const value = argv[++i];
      if (!value) {
        throw new Error(`${arg} requires a file path`);
      }
      options.changelogPath = path.resolve(value);
      continue;
    }
    if (arg.startsWith("-")) {
      throw new Error(`Unknown option: ${arg}`);
    }
    options.root = path.resolve(arg);
  }

  return options;
}

export function helpText(): string {
  return `semver-tag-align — assert package.json version matches git tag (+ optional CHANGELOG)

Usage:
  semver-tag-align [options] [root]

Options:
  -r, --root <dir>         Package root (default: cwd)
  -p, --package <path>     Path to package.json (default: <root>/package.json)
  -t, --tag <tag>          Release tag to compare (v-prefix ok). Else GITHUB_REF / git describe
  -c, --changelog <path>   CHANGELOG path (default: <root>/CHANGELOG.md)
      --require-changelog  Fail when CHANGELOG is missing or has no matching ## version
      --no-changelog       Skip CHANGELOG heading checks
      --json               Print machine-readable JSON result
  -h, --help               Show this help
  -V, --version            Show CLI version

Exit codes:
  0  all required checks passed
  1  mismatch or required changelog missing
  2  usage / unexpected error

Examples:
  semver-tag-align --root . --tag v1.2.3
  semver-tag-align --tag 1.2.3 --require-changelog
`;
}

function readOwnVersion(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const pkgPath = path.resolve(here, "..", "package.json");
  try {
    const raw = fs.readFileSync(pkgPath, "utf8");
    const parsed = JSON.parse(raw) as { version?: string };
    return parsed.version ?? "0.0.0";
  } catch {
    return "0.0.0";
  }
}

export function run(argv: string[]): number {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Error: ${message}\n`);
    process.stderr.write(helpText());
    return 2;
  }

  if (options.help) {
    process.stdout.write(helpText());
    return 0;
  }

  if (options.version) {
    process.stdout.write(`${readOwnVersion()}\n`);
    return 0;
  }

  try {
    const result = align({
      root: options.root,
      packagePath: options.packagePath,
      tag: options.tag,
      changelogPath: options.changelogPath,
      requireChangelog: options.requireChangelog,
      checkChangelog: options.checkChangelog,
    });

    if (options.json) {
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    } else {
      process.stdout.write(`${formatReport(result)}\n`);
    }

    return result.ok ? 0 : 1;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    process.stderr.write(`Error: ${message}\n`);
    return 2;
  }
}

const isDirect =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirect) {
  process.exitCode = run(process.argv.slice(2));
}
