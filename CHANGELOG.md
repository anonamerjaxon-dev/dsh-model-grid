# Changelog

## 1.3.0 — 2026-12-30

- Built-in **模型网格** settings section (client module) with live preview and persistence through the profile's `configEditor`; backed by a same-origin `POST /model-grid/api` route registered only when the profile has a `webServer`.
- New color modes: `colorMode: "palette"` (default; per-provider colors cycling in provider order) and `colorMode: "single"` with `singleColor`; customizable `palette` (up to 24 hex colors, invalid/duplicate entries dropped).
- New `columns` option (`0` auto, `1`–`12` fixed columns).
- Settings UI: toggles for grid/tints/countdown/collapsible groups, palette editor (add/remove/restore defaults), color pickers + hex fields, sliders for `tintAlpha`, `maxWidth`, `minCardWidth`, `gap`, `maxHeightVh`, column selector, reset.
- Settings changes now apply immediately: live preview after a 60 ms debounce and auto-save to the profile after 250 ms (no separate save button; failed saves show a retry action).
- Fix single-color mode: previews replace the host-injected `<style>` in place, so old palette `:nth-of-type` rules no longer override `colorMode: "single"` (and disabling the grid/tints removes styles immediately).
- Stronger hover/focus contrast on model cards: a deeper wash of the provider color (`tintAlpha × 2.2 + 0.06`).
- Collapsible provider groups (`collapsible: true`): click a provider heading or press Enter/Space to toggle; the collapsed set is remembered per provider in `localStorage`.
- Fixed the dsh-peakrate group spacing selector that was previously emitted twice.
- Tests for the new config model, the settings API and client registration.

## 1.1.0 — 2026-12-30

- Per-provider card backgrounds: each provider group gets a subtle tinted card (6-color cycle), matching hairline border, rounded corners and extra spacing between groups, for both pickers.
- New `tintProviders` (default `true`) and `tintAlpha` (default `0.08`, clamped 0–0.4) options.

## 1.0.0 — 2026-10-22

- Initial public release.
- Turns the composer model picker into a responsive card grid, grouped by provider.
- Supports the stock `dsh-client-ui-model-selection` dropdown and the `dsh-peakrate` model menu.
- Configurable width, card width, gap, height cap, and countdown visibility.
- Host-only delivery through `webserver/index-inject`; no client bundle rebuild.
- Unit tests and CI.
