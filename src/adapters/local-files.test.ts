import { expect, test, describe, afterEach } from "bun:test";
import { LocalFilesAdapter } from "./local-files.js";
import { mkdtempSync, writeFileSync, mkdirSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

function makeKb(): { dir: string; adapter: LocalFilesAdapter } {
  const dir = mkdtempSync(join(tmpdir(), "gatekeeper-kb-"));
  mkdirSync(join(dir, "engineering"));
  mkdirSync(join(dir, "sales"));

  writeFileSync(
    join(dir, "engineering", "arch.md"),
    "---\ntags: [technical, internal]\n---\n# Arch\nContent here."
  );
  writeFileSync(
    join(dir, "sales", "forecast.md"),
    "---\ntags: [sales]\n---\n# Forecast\nSales numbers."
  );
  writeFileSync(
    join(dir, "engineering", "untagged.md"),
    "# Untagged\nNo frontmatter here."
  );

  return { dir, adapter: new LocalFilesAdapter(dir) };
}

describe("LocalFilesAdapter", () => {
  const adapters: LocalFilesAdapter[] = [];
  afterEach(() => adapters.forEach((a) => a.close()));

  test("indexes tagged files correctly", () => {
    const { adapter } = makeKb();
    adapters.push(adapter);
    const records = adapter.allRecords();
    const arch = records.find((r) => r.path === "engineering/arch.md");
    expect(arch).toBeDefined();
    expect(arch!.tags).toContain("technical");
    expect(arch!.tags).toContain("internal");
  });

  test("indexes untagged files with empty tag set", () => {
    const { adapter } = makeKb();
    adapters.push(adapter);
    const records = adapter.allRecords();
    const untagged = records.find((r) => r.path === "engineering/untagged.md");
    expect(untagged).toBeDefined();
    expect(untagged!.tags).toEqual([]);
  });

  test("getFile returns full content for valid path", () => {
    const { adapter } = makeKb();
    adapters.push(adapter);
    const file = adapter.getFile("engineering/arch.md");
    expect(file).not.toBeNull();
    expect(file!.fullContent).toContain("Content here");
    expect(file!.tags).toContain("technical");
  });

  test("getFile returns null for non-existent path", () => {
    const { adapter } = makeKb();
    adapters.push(adapter);
    expect(adapter.getFile("engineering/nope.md")).toBeNull();
  });

  test("blocks path traversal via ../", () => {
    const { adapter } = makeKb();
    adapters.push(adapter);
    // Attempt to escape the KB root
    const file = adapter.getFile("../../../etc/passwd");
    expect(file).toBeNull();
  });

  test("blocks path traversal via encoded segments", () => {
    const { adapter } = makeKb();
    adapters.push(adapter);
    expect(adapter.getFile("engineering/../../etc/passwd")).toBeNull();
  });

  test("allRecords includes both directories", () => {
    const { adapter } = makeKb();
    adapters.push(adapter);
    const paths = adapter.allRecords().map((r) => r.path);
    expect(paths).toContain("engineering/arch.md");
    expect(paths).toContain("sales/forecast.md");
  });
});
