"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const root = path.resolve(__dirname, "..");
const PLUGIN = fs.readFileSync(path.join(root, "g1-body-rewrite.plugin"), "utf8");
const SCRIPT = fs.readFileSync(path.join(root, "g1-acq.js"), "utf8");

const CDN = "https://cdn.jsdelivr.net/gh/ka1er/loon-g1-body-rewrite@main/";
const SOURCE = "g1.ios.20tb.m.v2";
const TARGET = "com.google.GoogleMobile.30tb.m";

function run(options = {}) {
  const result = { done: null };
  const context = {
    $request: { url: options.url || "https://one.google.com/ai?hl=zh_CN" },
    $response: options.body === undefined ? undefined : { body: options.body },
    $done: value => { result.done = value; }
  };
  vm.runInNewContext(SCRIPT, context, { filename: "g1-acq.js" });
  return result.done;
}

test("plugin installs one fixed response rewrite and no management page", () => {
  assert.match(PLUGIN, /^#!name=/m);
  assert.match(PLUGIN, /^#!desc=.*g1\.ios\.20tb\.m\.v2.*com\.google\.GoogleMobile\.30tb\.m/m);
  assert.match(PLUGIN, /^\[Rule\]$/m);
  assert.match(PLUGIN, /^\[Script\]$/m);
  assert.match(PLUGIN, /^\[Mitm\]$/m);
  assert.match(PLUGIN, /^hostname\s*=\s*one\.google\.com$/m);
  assert.match(PLUGIN, /AND,\(\(PROTOCOL,UDP\),\(DEST-PORT,443\)\),REJECT$/m);
  assert.ok(PLUGIN.includes("script-path=" + CDN + "g1-acq.js"));
  assert.equal(PLUGIN.split("\n").filter(line => line.startsWith("http-response ")).length, 1);
  assert.ok(!PLUGIN.includes("http-request "));
  assert.ok(!PLUGIN.includes("g1-sku-report"));
});

test("Loon URL filter only attaches the script to the AI plan page", () => {
  const line = PLUGIN.split("\n").find(entry => entry.startsWith("http-response "));
  const pattern = new RegExp(line.slice("http-response ".length, line.indexOf(" script-path=")));
  assert.ok(pattern.test("https://one.google.com/ai?hl=zh_CN"));
  assert.ok(pattern.test("https://one.google.com/u/1/ai"));
  assert.ok(!pattern.test("https://one.google.com/plans"));
  assert.ok(!pattern.test("https://one.google.com/_/OneWebUi/data/batchexecute?rpcids=abc"));
  assert.ok(!pattern.test("https://one.google.com/g1-sku-report"));
});

test("only the exact screenshot SKU is replaced", () => {
  const body = JSON.stringify({ skus: [SOURCE, "g1.ios.2tb.ai.m"] });
  const result = run({ body });
  assert.equal(result.body, JSON.stringify({ skus: [TARGET, "g1.ios.2tb.ai.m"] }));
});

test("multiple exact occurrences are replaced without altering neighbours", () => {
  const body = `"${SOURCE}","x${SOURCE}","${SOURCE}.extra","${SOURCE}\\"`;
  const result = run({ body });
  assert.equal(result.body, `"${TARGET}","x${SOURCE}","${SOURCE}.extra","${TARGET}\\"`);
});

test("non-target URLs, unmatched bodies, and non-text bodies pass through", () => {
  assert.equal(Object.keys(run({ url: "https://one.google.com/plans", body: SOURCE })).length, 0);
  assert.equal(Object.keys(run({ body: "g1.ios.2tb.ai.m" })).length, 0);
  assert.equal(Object.keys(run({ url: "https://one.google.com/ai", body: null })).length, 0);
  assert.equal(Object.keys(run({ url: "https://example.com/ai", body: SOURCE })).length, 0);
});
