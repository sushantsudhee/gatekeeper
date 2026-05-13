import { readdirSync, statSync, readFileSync } from "fs";
import { join, relative } from "path";
import matter from "gray-matter";

export interface KbFile {
  type: "file";
  name: string;
  path: string;       // relative to KB root
  tags: string[];
}

export interface KbFolder {
  type: "folder";
  name: string;
  path: string;
  fileCount: number;
  children: (KbFile | KbFolder)[];
}

export type KbNode = KbFile | KbFolder;

export function buildKbTree(kbRoot: string): KbFolder {
  return walkDir(kbRoot, kbRoot);
}

function walkDir(dir: string, root: string): KbFolder {
  const name = dir === root ? "/" : dir.split("/").pop()!;
  const relPath = relative(root, dir);
  const children: KbNode[] = [];
  let fileCount = 0;

  let entries: string[];
  try {
    entries = readdirSync(dir).sort();
  } catch {
    return { type: "folder", name, path: relPath || ".", fileCount: 0, children: [] };
  }

  for (const entry of entries) {
    if (entry.startsWith(".")) continue;
    const full = join(dir, entry);
    const stat = statSync(full);

    if (stat.isDirectory()) {
      const sub = walkDir(full, root);
      children.push(sub);
      fileCount += sub.fileCount;
    } else if (entry.endsWith(".md")) {
      const rel = relative(root, full);
      const tags = readTags(full);
      children.push({ type: "file", name: entry, path: rel, tags });
      fileCount++;
    }
  }

  return { type: "folder", name, path: relPath || ".", fileCount, children };
}

function readTags(filePath: string): string[] {
  try {
    const { data } = matter(readFileSync(filePath, "utf-8"));
    if (!data.tags) return [];
    if (Array.isArray(data.tags)) return data.tags.map(String);
    if (typeof data.tags === "string") return [data.tags];
  } catch {}
  return [];
}
