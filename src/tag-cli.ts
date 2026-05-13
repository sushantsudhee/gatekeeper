#!/usr/bin/env bun
// Manage frontmatter tags on KB files without editing them manually.
//
// Usage:
//   bun run src/tag-cli.ts list [glob]
//   bun run src/tag-cli.ts add <glob> <tag> [<tag2> ...]
//   bun run src/tag-cli.ts remove <glob> <tag> [<tag2> ...]
//   bun run src/tag-cli.ts show <file>
//
// Examples:
//   bun run src/tag-cli.ts list "engineering/**"
//   bun run src/tag-cli.ts add "engineering/**" technical internal
//   bun run src/tag-cli.ts remove "sales/q4-forecast.md" external
//   bun run src/tag-cli.ts show docs/sales/q4-forecast.md

import { readFileSync, writeFileSync, readdirSync, statSync } from "fs";
import { join, relative, resolve } from "path";
import matter from "gray-matter";
import micromatch from "micromatch";

const KB_ROOT = resolve(process.env.GK_KB_PATH ?? "./docs");

function walkFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      results.push(...walkFiles(full));
    } else if (entry.endsWith(".md")) {
      results.push(full);
    }
  }
  return results;
}

function relPath(abs: string): string {
  return relative(KB_ROOT, abs);
}

function readTags(filePath: string): string[] {
  const raw = readFileSync(filePath, "utf-8");
  const { data } = matter(raw);
  const tags = data.tags;
  if (!tags) return [];
  if (Array.isArray(tags)) return tags.map(String);
  if (typeof tags === "string") return [tags];
  return [];
}

function writeTags(filePath: string, tags: string[]): void {
  const raw = readFileSync(filePath, "utf-8");
  const parsed = matter(raw);
  parsed.data.tags = tags.length > 0 ? tags : undefined;
  // Re-serialize: preserve body, update frontmatter
  const newFm = Object.keys(parsed.data).length > 0
    ? `---\n${Object.entries(parsed.data)
        .map(([k, v]) => {
          if (Array.isArray(v)) return `${k}: [${v.map((x) => JSON.stringify(x)).join(", ")}]`;
          return `${k}: ${JSON.stringify(v)}`;
        })
        .join("\n")}\n---\n`
    : "";
  writeFileSync(filePath, newFm + parsed.content.replace(/^\n/, ""));
}

function matchFiles(glob: string): string[] {
  const all = walkFiles(KB_ROOT);
  if (!glob) return all;
  return all.filter((f) => micromatch([relPath(f)], [glob]).length > 0);
}

// ─── Commands ────────────────────────────────────────────────────────────────

const [, , cmd, ...rest] = process.argv;

if (!cmd || cmd === "help" || cmd === "--help") {
  console.log(`gatekeeper tag — manage KB file tags

Commands:
  list [glob]                List files and their tags (default: all files)
  show <path>                Show tags for a specific file
  add <glob> <tag> [tags]    Add tags to matching files
  remove <glob> <tag> [tags] Remove tags from matching files

Examples:
  bun run src/tag-cli.ts list
  bun run src/tag-cli.ts list "sales/**"
  bun run src/tag-cli.ts add "engineering/**" technical internal
  bun run src/tag-cli.ts remove "sales/q4-forecast.md" external
  bun run src/tag-cli.ts show docs/engineering/arch.md

Environment:
  GK_KB_PATH   Root of the KB directory (default: ./docs)`);
  process.exit(0);
}

if (cmd === "list") {
  const [glob] = rest;
  const files = matchFiles(glob ?? "**");
  if (files.length === 0) {
    console.log(`No .md files match: ${glob ?? "**"}`);
    process.exit(0);
  }
  for (const f of files) {
    const tags = readTags(f);
    const tagStr = tags.length > 0 ? `  [${tags.join(", ")}]` : "  (no tags)";
    console.log(`${relPath(f)}${tagStr}`);
  }
  process.exit(0);
}

if (cmd === "show") {
  const [filePath] = rest;
  if (!filePath) { console.error("Usage: tag show <path>"); process.exit(1); }
  // Accept: absolute path, relative to cwd, or relative to KB_ROOT
  const candidates = [
    resolve(filePath),
    join(KB_ROOT, filePath),
  ];
  const abs = candidates.find((p) => { try { readFileSync(p); return true; } catch { return false; } });
  if (!abs) { console.error(`File not found: ${filePath}`); process.exit(1); }
  const tags = readTags(abs);
  console.log(`${relPath(abs)}: [${tags.join(", ") || "none"}]`);
  process.exit(0);
}

if (cmd === "add") {
  const [glob, ...tags] = rest;
  if (!glob || tags.length === 0) {
    console.error("Usage: tag add <glob> <tag> [tags...]");
    process.exit(1);
  }
  const files = matchFiles(glob);
  if (files.length === 0) { console.log(`No files match: ${glob}`); process.exit(0); }
  for (const f of files) {
    const existing = readTags(f);
    const merged = Array.from(new Set([...existing, ...tags]));
    writeTags(f, merged);
    console.log(`+ ${relPath(f)}: [${merged.join(", ")}]`);
  }
  console.log(`\nTagged ${files.length} file(s).`);
  process.exit(0);
}

if (cmd === "remove") {
  const [glob, ...tags] = rest;
  if (!glob || tags.length === 0) {
    console.error("Usage: tag remove <glob> <tag> [tags...]");
    process.exit(1);
  }
  const files = matchFiles(glob);
  if (files.length === 0) { console.log(`No files match: ${glob}`); process.exit(0); }
  for (const f of files) {
    const existing = readTags(f);
    const filtered = existing.filter((t) => !tags.includes(t));
    writeTags(f, filtered);
    console.log(`- ${relPath(f)}: [${filtered.join(", ") || "none"}]`);
  }
  console.log(`\nUpdated ${files.length} file(s).`);
  process.exit(0);
}

console.error(`Unknown command: ${cmd}. Run with --help for usage.`);
process.exit(1);
