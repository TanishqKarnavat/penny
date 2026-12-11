import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFile } from "node:fs/promises";

test("offline worker serves the shell and never intercepts credentials or API responses", async () => {
  const origin = "https://penny.example";
  const handlers = {};
  const cache = new Map();
  const worker = await readFile("scripts/worker.js", "utf8");
  vm.runInNewContext(worker, {
    cacheName: "penny-shell-1",
    files: ["/", "/assets/main.js"],
    self: {
      location: { origin },
      addEventListener: (name, cb) => (handlers[name] = cb),
    },
    caches: {
      open: async () => ({
        addAll: async (reqs) =>
          reqs.forEach((r) => cache.set(r.url, "cached " + r.url)),
        match: (key) => cache.get(key),
      }),
    },
    Request: class {
      constructor(url) {
        this.url = url;
      }
    },
    URL,
    fetch: async () => {
      throw Error("offline");
    },
  });
  let installed;
  handlers.install({ waitUntil: (p) => (installed = p) });
  await installed;
  const request = async (url, mode = "navigate", method = "GET") => {
    let response;
    handlers.fetch({
      request: { url, mode, method },
      respondWith: (p) => (response = p),
    });
    return response;
  };
  assert.equal(await request(origin + "/"), "cached /");
  assert.equal(
    await request(origin + "/assets/main.js", "cors"),
    "cached /assets/main.js",
  );
  assert.equal(await request(origin + "/?code=sample"), undefined);
  assert.equal(await request(origin + "/", "cors", "POST"), undefined);
  assert.equal(
    await request("https://example.supabase.co/rest/v1/expenses"),
    undefined,
  );
});
