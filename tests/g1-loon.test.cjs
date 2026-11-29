"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const root = path.resolve(__dirname, "..");
const PLUGIN = fs.readFileSync(path.join(root, "g1-body-rewrite.plugin"), "utf8");
const ACQ = fs.readFileSync(path.join(root, "g1-acq.js"), "utf8");
const REPORT = fs.readFileSync(path.join(root, "g1-sku-report.js"), "utf8");

const RAW = "https://raw.githubusercontent.com/ka1er/loon-g1-body-rewrite/main/";
const REPORT_URL = "https://one.google.com/g1-sku-report";
const ULTRA_TWENTY = "g1.ios.20tb.m.v2";
const ULTRA_THIRTY = "g1.ios.30tb.ai.pro.m";
const PRO_99P = "com.google.gemini.2tb.ai.m.3month_ip_99p";

function constant(source, name) {
  const match = new RegExp('var ' + name + ' = "([^"]+)"').exec(source);
  assert.ok(match, "missing constant " + name);
  return match[1];
}

const KEY = constant(ACQ, "KEY");
const TEST_KEY = constant(ACQ, "TEST_KEY");
const SCAN_KEY = constant(ACQ, "SCAN_KEY");
const DEBUG_KEY = constant(ACQ, "DEBUG_KEY");

function run(source, options = {}) {
  const storage = options.storage || new Map();
  const result = { done: null, logs: [] };
  const store = {
    read(key) {
      return storage.has(key) ? storage.get(key) : null;
    },
    write(value, key) {
      storage.set(key, value);
      return true;
    }
  };
  const context = {
    $request: {
      url: options.url || "https://one.google.com/ai?hl=zh_CN",
      method: options.method || "GET",
      headers: options.headers || { Accept: "text/html" }
    },
    $response: options.body === undefined ? undefined : {
      status: options.status || 200,
      headers: options.responseHeaders || { "Content-Type": "application/json" },
      body: options.body
    },
    $persistentStore: store,
    $done: value => { result.done = value; },
    console: { log: message => result.logs.push(String(message)) }
  };
  vm.runInNewContext(source, context, { filename: "g1.js" });
  return { ...result, storage };
}

function mapBody(body, storage) {
  return run(ACQ, { body, storage, url: "https://one.google.com/ai?hl=zh_CN" });
}

function revisionOf(storage) {
  const saved = JSON.parse(storage.get(KEY) || "null");
  return saved ? saved.revision : "";
}

test("plugin declares Loon sections and self-hosted scripts", () => {
  assert.match(PLUGIN, /^#!name=/m);
  assert.match(PLUGIN, /^#!desc=/m);
  assert.match(PLUGIN, /^\[Rule\]$/m);
  assert.match(PLUGIN, /^\[Script\]$/m);
  assert.match(PLUGIN, /^\[Mitm\]$/m);
  assert.match(PLUGIN, /^hostname\s*=\s*one\.google\.com$/m);
  assert.ok(PLUGIN.includes("script-path=" + RAW + "g1-acq.js"));
  assert.ok(PLUGIN.includes("script-path=" + RAW + "g1-sku-report.js"));
  assert.match(PLUGIN, /requires-body=true/);
  assert.match(PLUGIN, /AND,\(\(PROTOCOL,UDP\),\(DEST-PORT,443\)\),REJECT$/m);
  // Loon has no REJECT-NO-DROP policy, and the legacy [Rewrite] block must be gone.
  assert.ok(!PLUGIN.includes("REJECT-NO-DROP"));
  assert.ok(!PLUGIN.includes("[Rewrite]"));
});

test("scripts stay within the Loon script API", () => {
  for (const source of [ACQ, REPORT]) {
    assert.ok(!source.includes("$prefs"), "Quantumult X API leaked in");
    assert.ok(!source.includes("$httpAPI"));
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "");
    assert.ok(!code.includes("Shadowrocket"));
    assert.ok(!code.includes("小火箭"));
  }
});

test("plugin regexes match the URLs Loon will hand to the scripts", () => {
  const patternOf = kind => {
    const line = PLUGIN.split("\n").find(entry => entry.startsWith(kind + " "));
    assert.ok(line, "missing " + kind + " line");
    return new RegExp(line.slice(kind.length + 1, line.indexOf(" script-path=")));
  };
  const response = patternOf("http-response");
  const request = patternOf("http-request");

  for (const url of [
    "https://one.google.com/ai?hl=zh_CN",
    "https://one.google.com/plans",
    "https://one.google.com/u/1/ai",
    "https://one.google.com/_/OneWebUi/data/batchexecute?rpcids=abc"
  ]) {
    assert.ok(response.test(url), url);
  }
  assert.ok(!response.test("https://one.googleusercontent.com/x"));

  for (const url of [
    "https://one.google.com/g1-sku-report",
    "https://one.google.com/g1-sku-report/",
    "https://one.google.com/g1-sku-report?format=txt",
    "https://one.google.com/g1-sku-report?action=reset&revision=abc"
  ]) {
    assert.ok(request.test(url), url);
  }
  assert.ok(!request.test("https://one.google.com/g1-sku-reportX"));
  assert.ok(!request.test("https://one.google.com/ai?hl=zh_CN"));
});

test("default mapping rewrites Ultra 5x to the 0.05-discount Pro offer", () => {
  const body = JSON.stringify({ skus: [ULTRA_TWENTY, "g1.ios.2tb.ai.m"] });
  const out = mapBody(body);
  assert.equal(typeof out.done.body, "string");
  assert.ok(out.done.body.includes(PRO_99P));
  assert.ok(!out.done.body.includes(ULTRA_TWENTY));
  assert.ok(out.done.body.includes("g1.ios.2tb.ai.m"));
  assert.equal(out.done.body.split(PRO_99P).length - 1, 1);
});

test("token boundaries keep neighbouring identifiers intact", () => {
  const body = '{"a":"x' + ULTRA_TWENTY + 'y","b":"' + ULTRA_TWENTY + '\\""}';
  const out = mapBody(body);
  assert.ok(out.done.body.includes("x" + ULTRA_TWENTY + "y"));
  assert.ok(out.done.body.includes(PRO_99P + '\\"'));
});

test("non-target endpoints are logged but never rewritten", () => {
  const storage = new Map();
  const body = JSON.stringify({ skus: [ULTRA_TWENTY] });
  const out = run(ACQ, { body, storage, url: "https://one.google.com/_/OneWebUi/data/batchexecute?rpcids=abc" });
  assert.deepEqual(Object.keys(out.done).length, 0);
  const scan = JSON.parse(storage.get(SCAN_KEY));
  assert.equal(scan.schemaVersion, 1);
  assert.ok(scan.scannedResponses >= 1);
  assert.ok(scan.skus.some(row => row.id === ULTRA_TWENTY));
});

test("responses without a mapping pass through untouched", () => {
  const out = mapBody(JSON.stringify({ skus: ["g1.ios.2tb.ai.a"] }));
  assert.deepEqual(Object.keys(out.done).length, 0);
});

test("console page is served locally with the built-in default offer", () => {
  const out = run(REPORT, { url: REPORT_URL });
  assert.equal(out.done.response.status, 200);
  assert.match(out.done.response.headers["Content-Type"], /text\/html/);
  const html = out.done.response.body;
  assert.ok(html.includes(ULTRA_TWENTY));
  assert.ok(html.includes(PRO_99P));
  assert.ok(html.includes("tr-ultra-legacy"));
  assert.ok(html.includes("Loon"));
  assert.ok(!html.includes("Shadowrocket"));
});

test("console exports the debug log as a TXT attachment", () => {
  const out = run(REPORT, { url: REPORT_URL + "?format=txt" });
  assert.equal(out.done.response.status, 200);
  assert.match(out.done.response.headers["Content-Type"], /text\/plain/);
  assert.match(out.done.response.headers["Content-Disposition"], /attachment; filename="g1-debug-log\.txt"/);
  assert.ok(out.done.response.body.includes("iOS 实时抓包"));
});

test("applying the Turkey Ultra template then reaches the legacy SKU", () => {
  const storage = new Map();
  const page = run(REPORT, { url: REPORT_URL, storage }).done.response.body;
  const revision = /name=revision value="([a-z0-9-]+)"/.exec(page)[1];

  const applied = run(REPORT, {
    storage,
    url: REPORT_URL + "?revision=" + revision + "&preset=tr-ultra-legacy&action=preset"
  });
  assert.equal(applied.done.response.status, 303);
  assert.match(applied.done.response.headers.Location, /notice=preset/);

  const out = mapBody(JSON.stringify([ULTRA_THIRTY, ULTRA_TWENTY]), storage);
  assert.ok(out.done.body.includes("g1.ios.30tb.m"));
  assert.ok(out.done.body.includes("g1.ios.20tb.m"));
});

test("reset restores a single non-conflicting default rule", () => {
  const storage = new Map();
  const page = run(REPORT, { url: REPORT_URL, storage }).done.response.body;
  let revision = /name=revision value="([a-z0-9-]+)"/.exec(page)[1];
  run(REPORT, { storage, url: REPORT_URL + "?revision=" + revision + "&preset=tr-ultra-legacy&action=preset" });

  revision = revisionOf(storage);
  const reset = run(REPORT, { storage, url: REPORT_URL + "?revision=" + revision + "&action=reset" });
  assert.equal(reset.done.response.status, 303);
  assert.equal(JSON.parse(storage.get(KEY)).customized, false);

  const out = mapBody(JSON.stringify([ULTRA_TWENTY]));
  assert.ok(out.done.body.includes(PRO_99P));
});

test("stale revisions are rejected instead of silently overwritten", () => {
  const storage = new Map();
  const out = run(REPORT, {
    storage,
    url: REPORT_URL + "?revision=" + "0".repeat(48) + "&preset=pro-1yuan&action=preset"
  });
  assert.equal(out.done.response.status, 409);
  assert.ok(!storage.has(KEY));
});

test("both scripts share the same persistent keys", () => {
  assert.equal(constant(REPORT, "KEY"), KEY);
  assert.equal(constant(REPORT, "TEST_KEY"), TEST_KEY);
  assert.equal(constant(REPORT, "SCAN_KEY"), SCAN_KEY);
  assert.equal(constant(REPORT, "DEBUG_KEY"), DEBUG_KEY);
  assert.equal(constant(REPORT, "COLLECTOR_VERSION"), constant(ACQ, "VERSION"));
});
