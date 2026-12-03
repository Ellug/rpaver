import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";

// Load the real generator with a local Storage adapter so the tests can control
// pagination and metadata timing without a Firebase project.
const source = readFileSync(new URL("../utils/Storage.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const loadStorage = new Function("require", "exports", outputText);

function albumWith(list, getDownloadURL, signal = new AbortController().signal) {
  const storage = {};
  const sdk = { ref: (_, fullPath) => ({ fullPath }), list, getDownloadURL };
  const exports = {};
  loadStorage(name => {
    if (name === "firebase/storage") return sdk;
    if (name === "@/libs/firebaseConfig") return { storage };
    throw new Error(`Unexpected import: ${name}`);
  }, exports);
  return exports.fetchAlbumImageBatches("charactersIMG/example", signal);
}

function page(names, nextPageToken, prefixes = []) {
  return { items: names.map(name => ({ name })), prefixes, nextPageToken };
}

async function remainingImages(album) {
  const images = [];
  for await (const batch of album) images.push(...batch);
  return images;
}

test("the first photo can render while the other URLs and further listing are pending", { timeout: 3000 }, async () => {
  let resume;
  const later = new Promise(resolve => { resume = resolve; });
  const album = albumWith(async (_, { pageToken, maxResults }) => {
    if (!pageToken) return maxResults === 1 ? page(["a"], "b") : page(["a", "b"], "c");
    await later;
    return page(pageToken === "b" ? ["b", "c"] : ["c"]);
  }, async ({ name }) => {
    if (name !== "a") await later;
    return name;
  });

  try {
    assert.deepEqual(await album.next(), { done: false, value: ["a"] });
  } finally {
    resume();
  }
  assert.deepEqual(await remainingImages(album), ["b", "c"]);
});

test("a prefix-only page continues with its token and missing photos preserve the order of survivors", async () => {
  const requested = [];
  const album = albumWith(async (_, { pageToken }) => {
    requested.push(pageToken);
    if (pageToken == null) return page([], "photos", [{ name: "subfolder" }]);
    if (pageToken === "photos") return page(["gone"], "more");
    assert.equal(pageToken, "more");
    return page(["first", "second", "third"]);
  }, async ({ name }) => {
    if (name === "gone") throw Object.assign(new Error("File deleted"), { code: "storage/object-not-found" });
    if (name === "second") await new Promise(resolve => setImmediate(resolve));
    return name;
  });

  assert.deepEqual(await remainingImages(album), ["first", "second", "third"]);
  assert.deepEqual(requested.map(token => token ?? null), [null, "photos", "more"]);
});

test("leaving the album after its first photo stops subsequent requests", async () => {
  const controller = new AbortController();
  const requests = [];
  const album = albumWith(async (_, { pageToken }) => {
    requests.push("list");
    return pageToken ? page(["b"]) : page(["a"], "next");
  }, async ({ name }) => {
    requests.push(name);
    return name;
  }, controller.signal);

  assert.deepEqual((await album.next()).value, ["a"]);
  controller.abort();
  assert.deepEqual(await remainingImages(album), []);
  assert.deepEqual(requests, ["list", "a"]);
});

test("a cancelled URL lookup cannot publish a photo from the previous character", async () => {
  const controller = new AbortController();
  const album = albumWith(async () => page(["old-photo"]), async ({ name }) => {
    controller.abort();
    return name;
  }, controller.signal);

  assert.deepEqual(await remainingImages(album), []);
});

test("permission failures loading another page reach the caller after the first photo", async () => {
  const denied = Object.assign(new Error("Access denied"), { code: "storage/unauthorized" });
  const album = albumWith(async (_, { pageToken }) => {
    if (pageToken) throw denied;
    return page(["a"], "next");
  }, async ({ name }) => name);

  assert.deepEqual((await album.next()).value, ["a"]);
  await assert.rejects(album.next(), denied);
});
