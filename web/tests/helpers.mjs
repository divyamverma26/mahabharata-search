import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { SearchEngine } from "../js/engine.js";
import { Store } from "../js/store.js";

const SITE = fileURLToPath(new URL("../../site/", import.meta.url));

export async function realEngine() {
  const store = new Store(async (path) => new Uint8Array(await readFile(SITE + path)));
  const engine = new SearchEngine(store);
  try {
    await engine.load();
  } catch (cause) {
    throw new Error("build the index first: python -m indexer --out site", { cause });
  }
  return engine;
}
