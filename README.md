# dsh-model-grid

[![CI](https://github.com/anonamerjaxon-dev/dsh-model-grid/actions/workflows/ci.yml/badge.svg)](https://github.com/anonamerjaxon-dev/dsh-model-grid/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Turn the composer model picker in [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) from a long one-per-row list into a responsive **card grid**, grouped by provider.

| Before | After |
| --- | --- |
| ![before](docs/preview-before.png) | ![after](docs/preview-after.png) |

## Features

- **Responsive grid.** As many columns as fit the popup (`auto-fill`), never fewer than one, so it degrades gracefully on narrow windows.
- **Grouped by provider.** Each provider keeps its own section; the provider heading spans the full row.
- **Provider cards.** Each provider section is painted as a softly tinted card with a matching hairline border and breathing room between groups, so adjacent providers are easy to tell apart. Tune the wash with `tintAlpha`, or turn it off with `tintProviders: false`.
- **Clear hover state.** Hovering or keyboard-focusing a model card uses a deeper wash of the provider color, so the active row stays readable on top of the tinted card.
- **Per-provider colors or one color.** `colorMode: "palette"` (default) cycles a palette of hex colors across providers in menu order; `colorMode: "single"` paints every provider with `singleColor`. Colors are fully customizable in the settings section.
- **Collapsible providers.** Provider headings toggle their section on click or with Enter/Space, and the collapsed state is remembered per provider in the browser.
- **Works with both pickers.** The stock `dsh-client-ui-model-selection` dropdown *and* the third-party `dsh-peakrate` model menu (which replaces the stock trigger when installed). The stylesheet does not depend on either plugin being present.
- **Configurable.** Width, card width, gap, height cap, fixed or auto column count, colors, and whether to hide the long price countdown.
- **Built-in settings section.** A **模型网格** section appears in DSH settings (desktop/web profiles). Changes preview live on the real model picker and are saved automatically to the profile through the host's `configEditor` — no separate save step; failed saves offer a retry.
- **Upgrade-safe.** A single `<style>` is injected into the page `<head>` through the `webserver/index-inject` event; no client bundle is rebuilt. The optional settings API rides the existing web server, and headless profiles without one simply skip it.
- **No runtime dependencies.**

## Supported pickers

| Picker | What identifies it | Notes |
| --- | --- | --- |
| Stock `dsh-client-ui-model-selection` | `[data-menu-group]` sections, `[role="menuitemradio"]` buttons | Attribute-based selectors, so hashed CSS-module class names don't matter. |
| `dsh-peakrate` model menu | `.dsh-peakrate-ms-menu`, `.dsh-peakrate-ms-group`, `.dsh-peakrate-ms-option` | Optional; this plugin never depends on it. |

The rules are scoped so the two-cell root pane (Model / Reasoning effort) of the peakrate menu keeps its normal narrow width — only the grouped model list is widened.

## Install

This is a DSH **profile plugin**. It ships a host half (`index.js`: stylesheet injection and the settings API) and a web client half (`client.js`: registers the **模型网格** settings section), so it needs to be in `dsh.profile.bundles`.

```sh
# 1. add the dependency to a profile
dsh plugin --profile web add github:anonamerjaxon-dev/dsh-model-grid

# 2. add "dsh-model-grid" to dsh.profile.bundles in
#    ~/.dsh/profiles/web/package.json, then restart the profile
dsh web
```

If you prefer a local checkout:

```sh
dsh plugin --profile web add link:/path/to/dsh-model-grid
```

Then add the same `"dsh-model-grid"` entry to `dsh.profile.bundles` and restart.

> Restarting the profile is required: the host plugin is loaded at boot and the stylesheet is injected when the page is served.

## Configuration

Options are passed through the plugin entry's `config` and merged with the defaults.

| Key | Default | Description |
| --- | --- | --- |
| `maxWidth` | `900` | Hard cap on the popup width, in CSS px (clamped 240–4000). |
| `minCardWidth` | `200` | Minimum width of a model card, in CSS px (clamped 80–1200). |
| `gap` | `6` | Gap between cards, in CSS px (clamped 0–64). |
| `maxHeightVh` | `76` | Popup height cap, in `vh` (clamped 20–100). |
| `hideCountdown` | `true` | Hide the long "· 14h 23m" countdown in the price badge. |
| `tintProviders` | `true` | Paint each provider group as a tinted card. |
| `tintAlpha` | `0.08` | Alpha of the provider card wash (clamped 0–0.4). Border alpha follows at 2.5×; the hover wash deepens automatically (`tintAlpha × 2.2 + 0.06`). |
| `colorMode` | `"palette"` | `"palette"`: one color per provider, cycling through `palette` in provider order. `"single"`: every provider uses `singleColor`. |
| `singleColor` | `"#3b82f6"` | Hex color used when `colorMode` is `"single"`. |
| `palette` | 6-color default | Hex colors cycled in `"palette"` mode. Up to 24; invalid or duplicate entries are dropped. Default: `#3b82f6 #10b981 #f59e0b #8b5cf6 #ec4899 #06b6d4`. |
| `columns` | `0` | `0` = auto-fill from `minCardWidth`; `1`–`12` = fixed number of columns. |
| `collapsible` | `true` | Click a provider heading (or focus it and press Enter/Space) to collapse or expand that provider. The collapsed set is remembered in the browser's `localStorage` under `dsh-model-grid:collapsed:v1`. |
| `enabled` | `true` | When `false`, nothing is injected. |

Example — in the profile's `cordis.patch.yml`:

```yaml
- insert:
    - id: model-grid
      name: 'dsh-model-grid'
      config:
        maxWidth: 1100
        minCardWidth: 180
        hideCountdown: false
        colorMode: palette
        palette:
          - '#3b82f6'
          - '#10b981'
          - '#f59e0b'
        tintAlpha: 0.1
        columns: 4
```

### Color behavior

- **Palette mode** picks colors by **provider order in the menu**, not by provider name: the 1st provider gets `palette[0]`, the 2nd `palette[1]`, and so on; once the palette runs out it cycles from the start (e.g. 8 providers with 6 colors → colors 1, 2 repeat for providers 7 and 8). The selector is `[data-menu-group]:nth-of-type(Nn+i)` (and the equivalent `:nth-child` for dsh-peakrate).
- **Single mode** uses one color for every provider.
- The card background is `rgba(color, tintAlpha)`; the hairline border is `rgba(color, min(1, tintAlpha × 2.5))`.
- Hovering or keyboard-focusing a model card uses a deeper wash of the same provider color, so the highlighted row stays readable against the tinted card.
- When `collapsible` is on, provider headings get a small chevron and toggle their group; the collapsed state is stored per provider name in `localStorage`. Turning `collapsible` off clears the stored state.

## Settings

Open **Settings → 模型网格**.

![模型网格 settings section](docs/settings-page.png)

The section lets you:

- toggle the grid, the provider card tints, and collapsible provider groups;
- pick **每个供应商一个颜色** (palette) or **单个颜色** (single), edit any color with a picker or hex field, add/remove palette entries, and restore the default palette;
- tune `tintAlpha`, `columns`, `maxWidth`, `minCardWidth`, `gap`, `maxHeightVh` and `hideCountdown`;
- see a live preview of both the settings swatches and the real model picker; every change is previewed after a 60 ms debounce and then saved automatically after 250 ms through `POST /model-grid/api` (`op: "preview"` then `op: "set"` → profile `configEditor`), so there is no separate save button;
- **恢复默认** to reset the profile to the default config; if an auto-save fails the error is shown with a **重试保存** button.

The section talks to a same-origin JSON route registered only when the profile has a `webServer`:

| `op` | Body | Result |
| --- | --- | --- |
| `state` | `{}` | current resolved config, generated CSS, defaults |
| `preview` | `{ config }` (partial patch) | resolved draft + CSS, nothing saved |
| `set` | `{ config }` (partial patch) | merges, persists via `configEditor.edit`, updates live state |
| `reset` | `{}` | persists defaults |

Requests must be POST, come from a loopback socket with a loopback `Host`, and carry no `Origin`, an `app:` origin, or the same host origin. Profiles without a web server (headless) or without `configEditor` keep using the static config; the route is simply absent or returns a clear error.

## How it works

1. `apply(ctx, config)` listens for the host's `webserver/index-inject` event.
2. On every index response, the listener pushes one `{ kind: "style", text }` row.
3. DSH renders that row as a `<style>` block in `<head>`.
4. When a web server exists, `apply` also registers `POST /model-grid/api` for the settings section in `client.js`.
5. `client.js` registers the `模型网格` settings section via the `settings.section` slot. Live previews replace the text of the host-injected `<style>` (located by its generated-from-config marker) in place, so stale rules can never win a specificity fight; a temporary `<style id="dsh-model-grid-live">` is only used when no host style exists.

Because the CSS is generated from `css.js` at injection time, there is no file I/O and nothing to keep in sync. `buildCss()` and `resolveConfig()` are exported and unit-tested independently of the host.

## Compatibility

- DeepSeek Harness **0.2.1-rc.2** (declared in `package.json` → `dsh.compatibility`).
- Node.js **>= 22**.
- No bundler, no client build step.

## Development

```sh
git clone https://github.com/anonamerjaxon-dev/dsh-model-grid.git
cd dsh-model-grid
node --test
```

The test suite covers config defaults/clamping, palette and single color modes, fixed/auto columns, both picker selector sets, the countdown toggle, hover washes, collapsible groups, the injection table, the settings API (validation, same-origin guard, persistence), and the client settings registration.

### Maintainer: registry submission

Listing in the [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)
registry is a one-file pull request. The `scripts/` helpers automate it:

```sh
scripts/submit-to-market.sh --dry-run   # validate, change nothing
scripts/submit-to-market.sh             # open the PR
scripts/schedule-submit.sh              # one-shot launchd timer for the first eligible moment
scripts/schedule-submit.sh --uninstall  # remove the timer
```

The registry's CI enforces a **1-day minimum repository age**, which is exactly
what `schedule-submit.sh` waits for. See [`scripts/README.md`](scripts/README.md).

## License

[MIT](LICENSE) © 2026 Jackson Yao
