/**
 * CSS builder for dsh-model-grid.
 *
 * Kept separate from the plugin entry so it can be imported and unit-tested
 * without a running DSH host.
 */

/** Default provider palette (blue, green, amber, violet, rose, cyan). */
export const DEFAULT_PALETTE = Object.freeze([
  "#3b82f6",
  "#10b981",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
]);

/** Defaults, also documented in README.md. */
export const DEFAULT_CONFIG = Object.freeze({
  /** Hard cap on the popup width, in CSS px. */
  maxWidth: 900,
  /** Minimum width of a single model card, in CSS px (auto columns only). */
  minCardWidth: 200,
  /** Gap between cards, in CSS px. */
  gap: 6,
  /** Cap on the popup height, in vh. */
  maxHeightVh: 76,
  /** Hide the long "· 14h 23m" countdown in the price badge. */
  hideCountdown: true,
  /** Let provider headings collapse/expand their group; state is remembered in localStorage. */
  collapsible: true,
  /** Give every provider group a subtle tinted card so groups are easy to tell apart. */
  tintProviders: true,
  /** Alpha of the provider card tint, 0–0.4 (default 0.08 = a light wash). */
  tintAlpha: 0.08,
  /** "palette": one color per provider (cycling); "single": one color for all providers. */
  colorMode: "palette",
  /** Color used when colorMode is "single" (hex). */
  singleColor: "#3b82f6",
  /** Colors cycled across provider groups when colorMode is "palette" (hex strings). */
  palette: DEFAULT_PALETTE,
  /** Fixed number of card columns; 0 means auto-fill from minCardWidth. */
  columns: 0,
  /** Set false to inject nothing. */
  enabled: true,
});

/** RGB triplets of the default palette, kept for backwards compatibility. */
export const TINT_PALETTE = Object.freeze([
  "59, 130, 246",
  "16, 185, 129",
  "245, 158, 11",
  "139, 92, 246",
  "236, 72, 153",
  "6, 182, 212",
]);

/** Hard cap on palette length so a config cannot generate unbounded CSS. */
export const MAX_PALETTE = 24;

const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/**
 * Normalize a hex color to lowercase #rrggbb.
 * @param {unknown} value
 * @param {string|null} [fallback]
 * @returns {string|null}
 */
export function normalizeColor(value, fallback = null) {
  if (typeof value !== "string") return fallback;
  const raw = value.trim().toLowerCase();
  if (!HEX_COLOR.test(raw)) return fallback;
  if (raw.length === 4) {
    return `#${raw[1]}${raw[1]}${raw[2]}${raw[2]}${raw[3]}${raw[3]}`;
  }
  return raw;
}

/**
 * Convert a hex color to a CSS rgb() component list.
 * @param {string} hex
 * @returns {string} e.g. "59, 130, 246"
 */
export function hexToRgb(hex) {
  const c = normalizeColor(hex, "#000000");
  return `${Number.parseInt(c.slice(1, 3), 16)}, ${Number.parseInt(c.slice(3, 5), 16)}, ${Number.parseInt(c.slice(5, 7), 16)}`;
}

function numeric(value, fallback, min, max) {
  const n = typeof value === "number" ? value : Number.parseFloat(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function integer(value, fallback, min, max) {
  const n = typeof value === "number" ? value : Number.parseFloat(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function resolvePalette(value) {
  if (!Array.isArray(value)) return [...DEFAULT_PALETTE];
  const out = [];
  for (const item of value) {
    const color = normalizeColor(item, null);
    if (color !== null && !out.includes(color)) out.push(color);
    if (out.length >= MAX_PALETTE) break;
  }
  return out.length > 0 ? out : [...DEFAULT_PALETTE];
}

/**
 * Merge user config with defaults and clamp numeric values.
 * @param {object|undefined} input
 * @returns {typeof DEFAULT_CONFIG}
 */
export function resolveConfig(input) {
  const c = input !== null && typeof input === "object" ? input : {};
  return {
    maxWidth: numeric(c.maxWidth, DEFAULT_CONFIG.maxWidth, 240, 4000),
    minCardWidth: numeric(c.minCardWidth, DEFAULT_CONFIG.minCardWidth, 80, 1200),
    gap: numeric(c.gap, DEFAULT_CONFIG.gap, 0, 64),
    maxHeightVh: numeric(c.maxHeightVh, DEFAULT_CONFIG.maxHeightVh, 20, 100),
    hideCountdown:
      c.hideCountdown === undefined
        ? DEFAULT_CONFIG.hideCountdown
        : Boolean(c.hideCountdown),
    collapsible:
      c.collapsible === undefined
        ? DEFAULT_CONFIG.collapsible
        : Boolean(c.collapsible),
    tintProviders:
      c.tintProviders === undefined
        ? DEFAULT_CONFIG.tintProviders
        : Boolean(c.tintProviders),
    tintAlpha: numeric(c.tintAlpha, DEFAULT_CONFIG.tintAlpha, 0, 0.4),
    colorMode: c.colorMode === "single" ? "single" : "palette",
    singleColor: normalizeColor(c.singleColor, DEFAULT_CONFIG.singleColor),
    palette: resolvePalette(c.palette),
    columns: integer(c.columns, DEFAULT_CONFIG.columns, 0, 12),
    enabled:
      c.enabled === undefined ? DEFAULT_CONFIG.enabled : Boolean(c.enabled),
  };
}

/**
 * Per-provider card styling: a light wash, a matching hairline border and
 * breathing room between groups. In "palette" mode colors cycle through the
 * palette in provider order; in "single" mode every provider gets one color.
 * @param {typeof DEFAULT_CONFIG} c resolved config
 * @returns {string}
 */
function buildTintCss(c) {
  const alpha = Number(c.tintAlpha.toFixed(3));
  const borderAlpha = Number(Math.min(1, c.tintAlpha * 2.5).toFixed(3));
  const hoverAlpha = Number(Math.min(1, c.tintAlpha * 2.2 + 0.06).toFixed(3));
  const stock = "[data-menu-group]";
  const peak = ".dsh-peakrate-ms-groups .dsh-peakrate-ms-group";
  const vars = (rgb) =>
    `--mg-card-bg:rgba(${rgb}, ${alpha});--mg-card-border:rgba(${rgb}, ${borderAlpha});--mg-card-hover:rgba(${rgb}, ${hoverAlpha})`;
  let palette;

  if (c.colorMode === "single") {
    const rgb = hexToRgb(c.singleColor);
    palette = `${stock},${peak}{${vars(rgb)}}`;
  } else {
    const colors = c.palette;
    const n = colors.length;
    palette = colors
      .map((hex, i) => {
        const rgb = hexToRgb(hex);
        return `${stock}:nth-of-type(${n}n+${i + 1}),${peak}:nth-child(${n}n+${i + 1}){${vars(rgb)}}`;
      })
      .join("\n");
  }

  return `/* --- provider cards: subtle per-provider tint --- */
${stock}{${cardShell}}
${stock}+${stock}{margin-top:8px!important}
${stock}>[data-menu-group-heading]{padding:2px 4px 4px!important;background:transparent!important}
${stock}>[data-menu-group-heading][data-stuck]{background:linear-gradient(var(--mg-card-bg,transparent),var(--mg-card-bg,transparent)),var(--dsw-alias-menu-group-header-fill)!important}
${peak}{${cardShell}}
.dsh-peakrate-ms-groups .dsh-peakrate-ms-group+.dsh-peakrate-ms-group{margin-top:8px!important}
${palette}
`;
}

const cardShell =
  "box-sizing:border-box!important;padding:4px 5px 6px!important;border:1px solid var(--mg-card-border,transparent)!important;border-radius:var(--dsw-radius-md, 8px)!important;background:var(--mg-card-bg,transparent)!important";

/** Collapse/expand affordance for provider group headings. */
function buildCollapseCss() {
  const stockHeading = "[data-menu-group]>[data-menu-group-heading]";
  const peakHeading =
    ".dsh-peakrate-ms-groups .dsh-peakrate-ms-group>.dsh-peakrate-ms-groupTitle";
  return `/* --- collapsible provider groups --- */
${stockHeading},${peakHeading}{cursor:pointer;user-select:none}
${stockHeading}::after,${peakHeading}::after{content:"";display:inline-block;width:5px;height:5px;margin-left:6px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(45deg) translate(-1px,-1px);transition:transform .15s ease,opacity .15s ease;opacity:.6;vertical-align:middle}
[data-menu-group][data-mg-collapsed=true]>[data-menu-group-heading]::after,.dsh-peakrate-ms-groups .dsh-peakrate-ms-group[data-mg-collapsed=true]>.dsh-peakrate-ms-groupTitle::after{transform:rotate(-45deg);opacity:.8}
[data-menu-group][data-mg-collapsed=true]>button{display:none!important}
.dsh-peakrate-ms-groups .dsh-peakrate-ms-group[data-mg-collapsed=true]>:not(.dsh-peakrate-ms-groupTitle){display:none!important}
[data-menu-group][data-mg-collapsed=true],.dsh-peakrate-ms-groups .dsh-peakrate-ms-group[data-mg-collapsed=true]{padding-bottom:2px!important}`;
}

/**
 * Build the stylesheet for the given config.
 *
 * Two pickers are supported:
 *  - the stock `dsh-client-ui-model-selection` dropdown, identified by its
 *    `[data-menu-group]` sections (attribute-based, no hashed class names);
 *  - the `dsh-peakrate` model menu, identified by its `dsh-peakrate-ms-*`
 *    classes.
 *
 * @param {object|undefined} input
 * @returns {string} CSS text (empty when disabled)
 */
export function buildCss(input) {
  const c = resolveConfig(input);
  if (!c.enabled) return "";

  const width = `min(${c.maxWidth}px, calc(100vw - 32px))`;
  const height = `min(${c.maxHeightVh}vh, calc(100vh - 96px))`;
  const columns =
    c.columns >= 1
      ? `repeat(${c.columns}, minmax(0, 1fr))`
      : `repeat(auto-fill, minmax(min(${c.minCardWidth}px, 100%), 1fr))`;
  const gap = `${c.gap}px`;
  const hideCountdown = c.hideCountdown
    ? ".dsh-peakrate-ms-groups .dsh-peakrate-ms-rateCountdown{display:none!important}"
    : "";
  const tint = c.tintProviders ? buildTintCss(c) : "";
  const hover = `/* --- hover highlight --- */
[data-menu-group]>button{transition:background-color .12s ease!important}
[data-menu-group]>button:hover,[data-menu-group]>button:focus-visible{background:var(--mg-card-hover,rgba(125,125,125,.2))!important}
.dsh-peakrate-ms-groups .dsh-peakrate-ms-option{transition:background-color .12s ease!important}
.dsh-peakrate-ms-groups .dsh-peakrate-ms-option:hover,.dsh-peakrate-ms-groups .dsh-peakrate-ms-option:focus-visible{background:var(--mg-card-hover,rgba(125,125,125,.2))!important}`;
  const collapse = c.collapsible ? buildCollapseCss() : "";

  return `/* dsh-model-grid — generated from config; see README.md */
/* --- dsh-peakrate model menu --- */
.dsh-peakrate-ms-menu:has(.dsh-peakrate-ms-groups){width:${width}!important;min-width:${width}!important;max-width:${width}!important;max-height:${height}!important}
.dsh-peakrate-ms-groups .dsh-peakrate-ms-group{display:grid!important;grid-template-columns:${columns}!important;gap:${gap}!important;align-items:stretch!important}
.dsh-peakrate-ms-groups .dsh-peakrate-ms-groupTitle{grid-column:1/-1!important}
.dsh-peakrate-ms-groups .dsh-peakrate-ms-option{width:100%!important;min-width:0!important;max-width:100%!important}
.dsh-peakrate-ms-groups .dsh-peakrate-ms-optionCopy{flex:1 1 auto!important;min-width:0!important}
.dsh-peakrate-ms-groups .dsh-peakrate-ms-modelName{font-size:13px!important}
.dsh-peakrate-ms-groups .dsh-peakrate-ms-rate{flex:none!important;font-size:10px!important;padding:0 4px!important;gap:2px!important}
${hideCountdown}
.dsh-peakrate-ms-groups .dsh-peakrate-ms-check{flex:0 0 14px!important}
/* --- stock dsh-client-ui-model-selection dropdown (attribute-based) --- */
:has(> [role="menu"] > [data-menu-group]){width:${width}!important;max-width:${width}!important;max-height:${height}!important}
[data-menu-group]{display:grid!important;grid-template-columns:${columns}!important;gap:${gap}!important;align-items:stretch!important}
[data-menu-group]>[data-menu-group-heading],[data-menu-group]>[data-menu-group-start]{grid-column:1/-1!important}
[data-menu-group]>button{width:100%!important;min-width:0!important;max-width:100%!important}
${tint}
${hover}
${collapse}
`;
}
