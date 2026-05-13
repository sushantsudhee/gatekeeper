import { readdirSync, readFileSync, statSync, watch, realpathSync } from "fs";
import { join, relative, resolve } from "path";
import matter from "gray-matter";

export interface KbRecord {
  path: string; // relative to kbRoot, e.g. "engineering/arch.md"
  tags: string[];
}

export interface KbFile extends KbRecord {
  excerpt: string;
  fullContent: string;
}

export class LocalFilesAdapter {
  private kbRoot: string;
  private index: Map<string, KbRecord> = new Map();
  private watcher?: ReturnType<typeof watch>;

  constructor(kbRoot: string) {
    // realpathSync resolves symlinks — critical on macOS where /tmp → /private/tmp
    this.kbRoot = realpathSync(resolve(kbRoot));
    this.buildIndex();
    this.startWatcher();
  }

  private buildIndex(): void {
    this.index.clear();
    this.scanDir(this.kbRoot);
  }

  private scanDir(dir: string): void {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const abs = join(dir, entry.name);
      if (entry.isDirectory()) {
        this.scanDir(abs);
      } else if (entry.isFile() && entry.name.endsWith(".md")) {
        this.indexFile(abs);
      }
    }
  }

  private indexFile(absPath: string): void {
    const rel = this.safePath(absPath);
    if (!rel) return;
    try {
      const raw = readFileSync(absPath, "utf-8");
      const { data } = matter(raw);
      const tags: string[] = Array.isArray(data.tags) ? data.tags.map(String) : [];
      this.index.set(rel, { path: rel, tags });
    } catch {
      // Skip unreadable files
    }
  }

  private startWatcher(): void {
    this.watcher = watch(this.kbRoot, { recursive: true }, (_event, filename) => {
      if (!filename?.endsWith(".md")) return;
      // Rebuild the whole index on any change — simple and correct for small KBs
      this.buildIndex();
    });
  }

  // Returns all records in the index (for OPA bulk evaluation)
  allRecords(): KbRecord[] {
    return Array.from(this.index.values());
  }

  // Returns full content for an allowed file. Returns null if the path is unsafe.
  getFile(relPath: string): KbFile | null {
    const safe = this.safePath(resolve(this.kbRoot, relPath));
    if (!safe) return null;

    const record = this.index.get(safe);
    if (!record) return null;

    const absPath = join(this.kbRoot, safe);
    const raw = readFileSync(absPath, "utf-8");
    const { data, content } = matter(raw);
    const tags: string[] = Array.isArray(data.tags) ? data.tags.map(String) : [];
    const excerpt = content.trim().slice(0, 200).replace(/\n/g, " ");

    return { path: safe, tags, excerpt, fullContent: content.trim() };
  }

  // Returns excerpt-only record for a path (used in query_kb results)
  getExcerpt(relPath: string): KbFile | null {
    const safe = this.safePath(resolve(this.kbRoot, relPath));
    if (!safe) return null;

    const absPath = join(this.kbRoot, safe);
    try {
      const raw = readFileSync(absPath, "utf-8");
      const { data, content } = matter(raw);
      const tags: string[] = Array.isArray(data.tags) ? data.tags.map(String) : [];
      const excerpt = content.trim().slice(0, 200).replace(/\n/g, " ");
      return { path: safe, tags, excerpt, fullContent: "" };
    } catch {
      return null;
    }
  }

  // Validates that a resolved absolute path stays within kbRoot.
  // Handles symlinks (via realpathSync) and path traversal attempts.
  // Returns the relative path on success, null if the path escapes the KB root.
  private safePath(absPath: string): string | null {
    try {
      const real = realpathSync(absPath);
      if (!real.startsWith(this.kbRoot + "/") && real !== this.kbRoot) return null;
      return relative(this.kbRoot, real);
    } catch {
      // Path doesn't exist yet (e.g. during index rebuild) — use resolve without realpath
      const resolved = resolve(absPath);
      if (!resolved.startsWith(this.kbRoot + "/") && resolved !== this.kbRoot) return null;
      return relative(this.kbRoot, resolved);
    }
  }

  close(): void {
    this.watcher?.close();
  }
}
