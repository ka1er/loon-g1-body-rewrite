"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const root = path.resolve(__dirname, "..");
const PLUGIN = fs.readFileSync(path.join(root, "g1-body-rewrite.plugin"), "utf8");
const SCRIPT = fs.readFileSync(path.join(root, "g1-acq.js"), "utf8");

const CDN = "https://cdn.jsdelivr.net/gh/ka1er/loon-g1-body-rewrite@105b5266896c6b8fb1df8a6c3624793ecaab7d59/";
const SOURCE = "g1.ios.20tb.m.v2";
const TARGETS = [
  "com.google.GoogleMobile.30tb.m",
  "com.google.chrome.ios.30tb.m",
  "com.google.Gmail.30tb.m",
  "com.google.Maps.30tb.m",
  "com.google.calendar.30tb.m"
];

function run(options = {}) {
  const result = { done: null };
  const context = {
    $request: { url: options.url || "https://one.google.com/ai?hl=zh_CN" },
    $response: options.body === undefined ? undefined : { body: options.body },
    $argument: options.argument,
    $done: value => { result.done = value; }
  };
  vm.runInNewContext(SCRIPT, context, { filename: "g1-acq.js" });
  return result.done;
}

test("plugin exposes the five SKU choices with GoogleMobile as the default", () => {
  assert.match(PLUGIN, /^#!name=/m);
  assert.match(PLUGIN, /^#!loon_version=3\.5\.1\(983\)$/m);
  assert.match(PLUGIN, /^sku = select,"com\.google\.GoogleMobile\.30tb\.m"/m);
  for (const sku of TARGETS) assert.ok(PLUGIN.includes(`"${sku}"`));
  assert.match(PLUGIN, /^#!desc=.*g1\.ios\.20tb\.m\.v2/m);
  assert.match(PLUGIN, /^\[Argument\]$/m);
  assert.match(PLUGIN, /^\[Rule\]$/m);
  assert.match(PLUGIN, /^\[Script\]$/m);
  assert.match(PLUGIN, /^\[Mitm\]$/m);
  assert.match(PLUGIN, /^hostname\s*=\s*one\.google\.com$/m);
  assert.match(PLUGIN, /AND,\(\(PROTOCOL,UDP\),\(DEST-PORT,443\)\),REJECT$/m);
  assert.equal(PLUGIN.split("\n").filter(line => line.startsWith("response if ")).length, 1);
  assert.ok(PLUGIN.includes('script("' + CDN + 'g1-acq.js", {${sku}})'));
  assert.ok(!PLUGIN.includes("http-request "));
  assert.ok(!PLUGIN.includes("g1-sku-report"));
});

test("Loon URL filter only attaches the script to the AI plan page", () => {
  const line = PLUGIN.split("\n").find(entry => entry.startsWith("response if "));
  const patternSource = line.match(/~= (\/.*\/i) then/)[1];
  const pattern = new RegExp(patternSource.slice(1, -2), "i");
  assert.ok(pattern.test("https://one.google.com/ai?hl=zh_CN"));
  assert.ok(pattern.test("https://one.google.com/u/1/ai"));
  assert.ok(!pattern.test("https://one.google.com/plans"));
  assert.ok(!pattern.test("https://one.google.com/_/OneWebUi/data/batchexecute?rpcids=abc"));
  assert.ok(!pattern.test("https://one.google.com/g1-sku-report"));
});

test("the selected target SKU replaces the source SKU", () => {
  const body = JSON.stringify({ skus: [SOURCE, "g1.ios.2tb.ai.m"] });
  for (const targetSku of TARGETS) {
    const result = run({ body, argument: { sku: targetSku } });
    assert.equal(result.body, JSON.stringify({ skus: [targetSku, "g1.ios.2tb.ai.m"] }));
  }
});

test("the default target is used when no valid plugin argument is available", () => {
  const result = run({ body: SOURCE, argument: { sku: "unknown" } });
  assert.equal(result.body, TARGETS[0]);
});

test("multiple exact occurrences are replaced without altering neighbours", () => {
  const body = `"${SOURCE}","x${SOURCE}","${SOURCE}.extra","${SOURCE}\\"`;
  const result = run({ body });
  assert.equal(result.body, `"${TARGETS[0]}","x${SOURCE}","${SOURCE}.extra","${TARGETS[0]}\\"`);
});

test("non-target URLs, unmatched bodies, and non-text bodies pass through", () => {
  assert.equal(Object.keys(run({ url: "https://one.google.com/plans", body: SOURCE })).length, 0);
  assert.equal(Object.keys(run({ body: "g1.ios.2tb.ai.m" })).length, 0);
  assert.equal(Object.keys(run({ url: "https://one.google.com/ai", body: null })).length, 0);
  assert.equal(Object.keys(run({ url: "https://example.com/ai", body: SOURCE })).length, 0);
});
