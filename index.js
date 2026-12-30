/**
 * dsh-model-grid — host half.
 *
 * Turns the composer model picker (the popup in the chat input bar) from a
 * long one-per-row list into a responsive card grid, one grid per provider.
 *
 * Delivery: the stylesheet is pushed through the `webserver/index-inject`
 * event, the same hook DSH's own plugin surfaces use to add a `<style>` to the
 * page `<head>`. It applies on every page load, survives a restart, and never
 * touches a client bundle — so unrelated local patches are never rebuilt.
 *
 * Settings: when the profile exposes a `webServer`, a same-origin JSON route
 * at `POST /model-grid/api` backs the settings section registered by
 * `client.js`. It previews a draft config and persists it through the profile's
 * `configEditor`. Profiles without a web server (headless) simply skip the
 * route and keep the static config.
 *
 * Supported pickers (see css.js):
 *  - the stock `dsh-client-ui-model-selection` dropdown;
 *  - the `dsh-peakrate` model menu, which replaces the stock trigger when it is
 *    installed.
 */

import { buildCss, resolveConfig, DEFAULT_CONFIG } from "./css.js";

export const name = "model-grid";

/** Route path backing the settings section. */
export const API_PATH = "/model-grid/api";

const BODY_LIMIT = 32 * 1024;
const LOOPBACK_HOST = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;
const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
};
const CONFIG_KEYS = new Set(Object.keys(DEFAULT_CONFIG));

function sendJson(res, status, body) {
  res.writeHead(status, JSON_HEADERS);
  res.end(JSON.stringify(body));
}

function sendError(res, status, code, message) {
  sendJson(res, status, { ok: false, code, message });
}

/**
 * Same-origin guard for the settings API: only loopback sockets, only
 * loopback Host headers, and only an absent, app-scheme or same-host Origin.
 * @param {import("node:http").IncomingMessage} req
 * @returns {boolean}
 */
export function sameOrigin(req) {
  const socket = req.socket || {};
  const address = socket.remoteAddress || "";
  const loopbackSocket =
    address === "::1" ||
    address.startsWith("127.") ||
    address.startsWith("::ffff:127.");
  if (!loopbackSocket) return false;

  const host = req.headers && req.headers.host;
  if (typeof host !== "string" || !LOOPBACK_HOST.test(host)) return false;

  const origin = req.headers && req.headers.origin;
  if (origin === undefined || origin === "") return true;
  if (/^app:/i.test(origin)) return true;
  return origin === "http://" + host || origin === "https://" + host;
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > BODY_LIMIT) {
        reject(new Error("request body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve(text === "" ? {} : JSON.parse(text));
      } catch {
        reject(new Error("invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

/**
 * Validate a partial config patch: plain object, known keys only.
 * @param {unknown} input
 * @returns {{ patch?: Record<string, unknown>, error?: string }}
 */
export function validatePatch(input) {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    return { error: "config must be an object" };
  }
  const patch = {};
  for (const key of Object.keys(input)) {
    if (!CONFIG_KEYS.has(key)) return { error: "unknown config key: " + key };
    patch[key] = input[key];
  }
  return { patch };
}

/**
 * Handle one settings API request.
 * @param {object} ctx cordis context
 * @param {{ config: ReturnType<typeof resolveConfig> }} state plugin state
 * @param {import("node:http").IncomingMessage} req
 * @param {import("node:http").ServerResponse} res
 */
export async function handleApi(ctx, state, req, res) {
  if (req.method !== "POST") {
    res.setHeader("allow", "POST");
    sendError(res, 405, "EMETHOD", "POST only");
    return;
  }
  if (!sameOrigin(req)) {
    sendError(res, 403, "EORIGIN", "cross-origin request rejected");
    return;
  }

  let body;
  try {
    body = await readJson(req);
  } catch (error) {
    sendError(res, 400, "EBODY", String(error && error.message ? error.message : error));
    return;
  }

  const op = body && typeof body.op === "string" ? body.op : "";
  try {
    if (op === "state") {
      sendJson(res, 200, {
        ok: true,
        config: state.config,
        css: buildCss(state.config),
        defaults: DEFAULT_CONFIG,
      });
      return;
    }

    if (op === "preview") {
      const { patch, error } = validatePatch(body.config);
      if (error) {
        sendError(res, 400, "ECONFIG", error);
        return;
      }
      const next = resolveConfig({ ...state.config, ...patch });
      sendJson(res, 200, { ok: true, config: next, css: buildCss(next) });
      return;
    }

    if (op === "set" || op === "reset") {
      let next;
      if (op === "reset") {
        next = resolveConfig(DEFAULT_CONFIG);
      } else {
        const { patch, error } = validatePatch(body.config);
        if (error) {
          sendError(res, 400, "ECONFIG", error);
          return;
        }
        next = resolveConfig({ ...state.config, ...patch });
      }

      const editor = typeof ctx.get === "function" ? ctx.get("configEditor") : undefined;
      const entry = ctx.fiber && ctx.fiber.entry;
      if (!editor || typeof editor.edit !== "function" || entry === undefined) {
        sendError(
          res,
          409,
          "ENOEDITOR",
          "当前 profile 不支持保存插件配置（缺少 configEditor）",
        );
        return;
      }

      try {
        await editor.edit(entry, (current) => ({
          ...(current && typeof current === "object" ? current : {}),
          ...next,
        }));
      } catch (error) {
        sendError(res, 409, "ESAVE", String(error && error.message ? error.message : error));
        return;
      }

      state.config = next;
      sendJson(res, 200, { ok: true, config: next, css: buildCss(next) });
      return;
    }

    sendError(res, 400, "EOP", "unknown op: " + (op || "(missing)"));
  } catch (error) {
    sendError(res, 500, "EIO", String(error && error.message ? error.message : error));
  }
}

/**
 * @param {object} ctx cordis context
 * @param {object} [config] plugin config, see DEFAULT_CONFIG in css.js
 */
export function apply(ctx, config) {
  const state = { config: resolveConfig(config) };

  ctx.on("webserver/index-inject", (table) => {
    const css = buildCss(state.config);
    if (css) table.push({ kind: "style", text: css });
  });

  if (typeof ctx.inject !== "function") return;
  ctx.inject(["webServer"], (inner) => {
    const web = inner.webServer;
    if (!web || typeof web.register !== "function") return;
    const scope = inner && typeof inner.effect === "function" ? inner : ctx;
    scope.effect(
      () =>
        web.register({
          kind: "exact",
          path: API_PATH,
          handler: (req, res) => handleApi(ctx, state, req, res),
        }),
      "model-grid.route()",
    );
  });
}
