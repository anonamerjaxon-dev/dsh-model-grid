import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_CONFIG,
  DEFAULT_PALETTE,
  MAX_PALETTE,
  buildCss,
  hexToRgb,
  normalizeColor,
  resolveConfig,
} from "../css.js";
import { API_PATH, apply, validatePatch } from "../index.js";

test("normalizeColor expands short hex and rejects junk", () => {
  assert.equal(normalizeColor("#ABC"), "#aabbcc");
  assert.equal(normalizeColor(" #3B82F6 "), "#3b82f6");
  assert.equal(normalizeColor("blue"), null);
  assert.equal(normalizeColor(42, "#000000"), "#000000");
});

test("hexToRgb converts colors", () => {
  assert.equal(hexToRgb("#3b82f6"), "59, 130, 246");
  assert.equal(hexToRgb("#fff"), "255, 255, 255");
});

test("resolveConfig normalizes color settings", () => {
  assert.equal(resolveConfig({ colorMode: "single" }).colorMode, "single");
  assert.equal(resolveConfig({ colorMode: "weird" }).colorMode, "palette");
  assert.equal(resolveConfig({ singleColor: "#F00" }).singleColor, "#ff0000");
  assert.equal(resolveConfig({ singleColor: "nope" }).singleColor, DEFAULT_CONFIG.singleColor);
  assert.equal(resolveConfig({ columns: 99 }).columns, 12);
  assert.equal(resolveConfig({ columns: -3 }).columns, 0);
  assert.equal(resolveConfig({ columns: 2.6 }).columns, 3);
  assert.equal(resolveConfig({ columns: "x" }).columns, 0);
});

test("resolvePalette drops invalid and duplicate colors", () => {
  const palette = resolveConfig({ palette: ["#111111", "bad", "#111111", "#222", 7] }).palette;
  assert.deepEqual(palette, ["#111111", "#222222"]);
  assert.deepEqual(resolveConfig({ palette: [] }).palette, [...DEFAULT_PALETTE]);
  assert.deepEqual(resolveConfig({ palette: "nope" }).palette, [...DEFAULT_PALETTE]);
});

test("resolvePalette caps the palette length", () => {
  const many = Array.from({ length: 40 }, (_, i) => "#" + (0x100000 + i * 0x101).toString(16).padStart(6, "0").slice(-6));
  assert.equal(resolveConfig({ palette: many }).palette.length, MAX_PALETTE);
});

test("palette mode cycles colors by provider order", () => {
  const css = buildCss({ palette: ["#111111", "#222222"], tintAlpha: 0.1 });
  assert.match(css, /\[data-menu-group\]:nth-of-type\(2n\+1\),\.dsh-peakrate-ms-groups \.dsh-peakrate-ms-group:nth-child\(2n\+1\)\{--mg-card-bg:rgba\(17, 17, 17, 0\.1\);--mg-card-border:rgba\(17, 17, 17, 0\.25\);--mg-card-hover:rgba\(17, 17, 17, 0\.28\)\}/);
  assert.match(css, /:nth-of-type\(2n\+2\),.*:nth-child\(2n\+2\)\{--mg-card-bg:rgba\(34, 34, 34, 0\.1\)/);
  assert.doesNotMatch(css, /6n\+1/);
});

test("single mode paints every provider with one color", () => {
  const css = buildCss({ colorMode: "single", singleColor: "#ff0000", tintAlpha: 0.08 });
  assert.match(css, /\[data-menu-group\],\.dsh-peakrate-ms-groups \.dsh-peakrate-ms-group\{--mg-card-bg:rgba\(255, 0, 0, 0\.08\);--mg-card-border:rgba\(255, 0, 0, 0\.2\);--mg-card-hover:rgba\(255, 0, 0, 0\.236\)\}/);
  assert.doesNotMatch(css, /nth-of-type\(/);
});

test("hover highlight uses a stronger wash derived from tintAlpha", () => {
  const css = buildCss({ tintProviders: false });
  assert.match(css, /\[data-menu-group\]>button:hover,\[data-menu-group\]>button:focus-visible\{background:var\(--mg-card-hover,rgba\(125,125,125,\.2\)\)!important\}/);
  assert.match(css, /\.dsh-peakrate-ms-groups \.dsh-peakrate-ms-option:hover/);
  const tinted = buildCss({ tintAlpha: 0.4, singleColor: "#000000", colorMode: "single" });
  assert.match(tinted, /--mg-card-hover:rgba\(0, 0, 0, 0\.94\)/);
});

test("collapsible groups are on by default and can be turned off", () => {
  assert.equal(DEFAULT_CONFIG.collapsible, true);
  assert.equal(resolveConfig({}).collapsible, true);
  assert.equal(resolveConfig({ collapsible: false }).collapsible, false);
  const css = buildCss({});
  assert.match(css, /\[data-menu-group\]\[data-mg-collapsed=true\]>button\{display:none!important\}/);
  assert.match(css, /dsh-peakrate-ms-groupTitle::after\{content:""/);
  assert.doesNotMatch(buildCss({ collapsible: false }), /data-mg-collapsed/);
});

test("fixed columns replace the auto-fill grid", () => {
  const css = buildCss({ columns: 3 });
  assert.match(css, /grid-template-columns:repeat\(3, minmax\(0, 1fr\)\)!important/);
  assert.doesNotMatch(css, /auto-fill/);
  assert.match(buildCss({ columns: 0 }), /auto-fill, minmax\(min\(200px, 100%\), 1fr\)/);
});

test("validatePatch accepts known keys and rejects others", () => {
  assert.deepEqual(validatePatch({ gap: 8, colorMode: "single" }), { patch: { gap: 8, colorMode: "single" } });
  assert.match(validatePatch({ bogus: 1 }).error, /unknown config key: bogus/);
  assert.match(validatePatch(null).error, /object/);
  assert.match(validatePatch([]).error, /object/);
});

test("apply registers the settings API route when a web server exists", () => {
  let route = null;
  let injected = null;
  let disposed = false;
  const ctx = {
    on() {},
    inject(deps, cb) {
      injected = deps;
      cb({
        webServer: { register(r) { route = r; return () => { disposed = true; }; } },
        effect(fn) { fn(); },
      });
    },
  };
  apply(ctx, {});
  assert.deepEqual(injected, ["webServer"]);
  assert.equal(route.kind, "exact");
  assert.equal(route.path, API_PATH);
  assert.equal(typeof route.handler, "function");
  assert.equal(disposed, false);
});

test("apply skips the route when no web server exists", () => {
  const ctx = { on() {}, inject(deps, cb) { cb({}); } };
  assert.doesNotThrow(() => apply(ctx, {}));
});
