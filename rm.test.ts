import { $ } from "bun";
import { expect, test, describe, beforeAll, afterAll } from "bun:test";
import { writeFileSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { decode } from "../src/pap";

const TEST_DIR = "rm_test_dir";

describe("rm tool", () => {
  beforeAll(() => {
    try { rmSync(TEST_DIR, { recursive: true, force: true }); } catch (e) {}
    mkdirSync(TEST_DIR);
    writeFileSync(`${TEST_DIR}/file.txt`, "data");
    mkdirSync(`${TEST_DIR}/nested`);
    writeFileSync(`${TEST_DIR}/nested/inner.txt`, "data");
  });

  afterAll(() => {
    try { rmSync(TEST_DIR, { recursive: true, force: true }); } catch (e) {}
  });

  test("should delete a file", async () => {
    const target = `${TEST_DIR}/file.txt`;
    const { stdout } = await $`bun rm/rm.ts ${target}`.quiet();
    const results = decode(stdout.toString().trim())[0];
    expect(results[0].status).toBe("DELETED");
    expect(existsSync(target)).toBe(false);
  });

  test("should delete a directory recursively with -r", async () => {
    const target = `${TEST_DIR}/nested`;
    const { stdout } = await $`bun rm/rm.ts -r ${target}`.quiet();
    const results = decode(stdout.toString().trim())[0];
    expect(results[0].status).toBe("DELETED");
    expect(existsSync(target)).toBe(false);
  });

  test("should block deletion outside of workspace", async () => {
    // Attempting to delete something that is definitely outside or protected (like root on linux or just upward)
    const target = "../../outside.txt";
    const { stdout } = await $`bun rm/rm.ts ${target}`.quiet();
    const results = decode(stdout.toString().trim())[0];
    expect(results[0].status).toBe("FAILED");
    expect(results[0].error).toContain("Access denied");
  });

  test("rm tool > help payload structure", async () => {
    const { stdout } = await $`bun rm/rm.ts -h`.quiet();
    const blocks = decode(stdout.toString().trim());
    expect(blocks.length).toBe(5);
    const helpMap = blocks[4];
    expect(helpMap.usage).toEqual(blocks[3]);
  });
});
