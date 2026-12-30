import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";

import { API_PATH, handleApi, sameOrigin } from "../index.js";
import { DEFAULT_CONFIG, buildCss, resolveConfig } from "../css.js";

function makeReq(body, options = {}) {
  const payload = body === undefined ? "" : typeof body === "string" ? body : JSON.stringify(body);
  const req = Readable.from(payload === "" ? [] : [Buffer.from(payload)]);
  req.method = options.method || "POST";
  req.headers = { host: "127.0.0.1:59335", ...(options.headers || {}) };
  req.socket = { remoteAddress: options.remoteAddress || "127.0.0.1" };
  return req;
}

function makeRes() {
  return {
    status: 0,
    headers: {},
    body: "",
    setHeader(key, value) { this.headers[key.toLowerCase()] = value; },
    writeHead(status, headers) {
      this.status = status;
      for (const [key, value] of Object.entries(headers || {})) this.headers[key.toLowerCase()] = value;
    },
    end(chunk) {
      if (chunk !== undefined) this.body += String(chunk);
    },
  };
}

function parse(res) {
  return JSON.parse(res.body);
}

async function call(state, body, options = {}) {
  const req = makeReq(body, options);
  const res = makeRes();
  await handleApi(options.ctx || {}, state, req, res);
  return res;
}

function makeState(config = {}) {
  return { config: resolveConfig(config) };
}

function makeCtx() {
  const calls = [];
  const ctx = {
    fiber: { entry: { id: "model-grid" } },
    get(name) {
      if (name !== "configEditor") return undefined;
      return {
        async edit(entry, change) {
          calls.push({ entry, before: {}, after: change({}) });
        },
      };
    },
  };
  return { ctx, calls };
}

test("sameOrigin accepts loopback same-origin requests", () => {
  assert.equal(sameOrigin(makeReq({}, {})), true);
  assert.equal(sameOrigin(makeReq({}, { headers: { origin: "app://dsh" } })), true);
  assert.equal(sameOrigin(makeReq({}, { headers: { origin: "http://127.0.0.1:59335" } })), true);
  assert.equal(sameOrigin(makeReq({}, { remoteAddress: "::ffff:127.0.0.1" })), true);
});

test("sameOrigin rejects remote sockets, hosts and origins", () => {
  assert.equal(sameOrigin(makeReq({}, { remoteAddress: "10.0.0.8" })), false);
  assert.equal(sameOrigin(makeReq({}, { headers: { host: "evil.example" } })), false);
  assert.equal(sameOrigin(makeReq({}, { headers: { origin: "https://evil.example" } })), false);
  assert.equal(sameOrigin(makeReq({}, { headers: { origin: "null" } })), false);
});

test("state returns the resolved config and css", async () => {
  const state = makeState({ gap: 12 });
  const res = await call(state, { op: "state" });
  assert.equal(res.status, 200);
  const data = parse(res);
  assert.equal(data.ok, true);
  assert.equal(data.config.gap, 12);
  assert.equal(data.css, buildCss({ gap: 12 }));
  assert.deepEqual(data.defaults, DEFAULT_CONFIG);
});

test("preview resolves a draft without touching the saved config", async () => {
  const state = makeState({});
  const res = await call(state, {
    op: "preview",
    config: { colorMode: "single", singleColor: "#ff0000", columns: 4 },
  });
  const data = parse(res);
  assert.equal(res.status, 200);
  assert.equal(data.config.colorMode, "single");
  assert.equal(data.config.singleColor, "#ff0000");
  assert.equal(data.config.columns, 4);
  assert.match(data.css, /rgba\(255, 0, 0, 0\.08\)/);
  assert.equal(state.config.colorMode, "palette");
});

test("set persists the merged config through configEditor and updates state", async () => {
  const state = makeState({ gap: 6 });
  const { ctx, calls } = makeCtx();
  const res = await call(state, { op: "set", config: { gap: 10, palette: ["#111111", "#222222"] } }, { ctx });
  assert.equal(res.status, 200);
  const data = parse(res);
  assert.equal(data.config.gap, 10);
  assert.deepEqual(data.config.palette, ["#111111", "#222222"]);
  assert.equal(state.config.gap, 10);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].entry, { id: "model-grid" });
  assert.equal(calls[0].after.gap, 10);
  assert.equal(calls[0].after.maxWidth, DEFAULT_CONFIG.maxWidth);
});

test("reset persists defaults", async () => {
  const state = makeState({ gap: 20, colorMode: "single", columns: 5 });
  const { ctx, calls } = makeCtx();
  const res = await call(state, { op: "reset" }, { ctx });
  assert.equal(res.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].after.gap, DEFAULT_CONFIG.gap);
  assert.equal(calls[0].after.colorMode, "palette");
  assert.equal(state.config.gap, DEFAULT_CONFIG.gap);
});

test("set reports a missing configEditor", async () => {
  const state = makeState({});
  const res = await call(state, { op: "set", config: { gap: 8 } });
  assert.equal(res.status, 409);
  assert.equal(parse(res).code, "ENOEDITOR");
  assert.equal(state.config.gap, DEFAULT_CONFIG.gap);
});

test("set reports a configEditor failure and keeps state", async () => {
  const state = makeState({});
  const ctx = {
    fiber: { entry: { id: "model-grid" } },
    get: () => ({ edit: async () => { throw new Error("read-only layer"); } }),
  };
  const res = await call(state, { op: "set", config: { gap: 9 } }, { ctx });
  assert.equal(res.status, 409);
  assert.match(parse(res).message, /read-only layer/);
  assert.equal(state.config.gap, DEFAULT_CONFIG.gap);
});

test("requests are validated", async () => {
  const state = makeState({});
  assert.equal((await call(state, { op: "set", config: { bogus: 1 } })).status, 400);
  assert.equal((await call(state, { op: "nope" })).status, 400);
  assert.equal((await call(state, {}, { method: "GET" })).status, 405);
  assert.equal((await call(state, { op: "state" }, { headers: { origin: "https://evil.example" } })).status, 403);
  assert.equal((await call(state, "{not json")).status, 400);
});

test("API_PATH is exposed for the client", () => {
  assert.equal(API_PATH, "/model-grid/api");
});
