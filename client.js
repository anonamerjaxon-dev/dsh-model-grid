/**
 * dsh-model-grid — client half (settings section).
 *
 * Registers a "模型网格" section in DSH settings. The section edits a draft
 * config, previews it live against the real model picker via the host route
 * POST /model-grid/api (op: "preview"), and saves it to the profile through the
 * host's configEditor (op: "set" / "reset").
 */

window.__ModuleLoader__.load({
  id: "dsh-model-grid",
  factory(require) {
    const React = require("react");
    const h = React.createElement;
    const { useState, useEffect, useRef, useCallback } = React;

    const API = "/model-grid/api";
    const LIVE_STYLE_ID = "dsh-model-grid-live";
    const CLIENT_STYLE_ID = "dsh-model-grid-settings-style";
    const MAX_PALETTE = 24;
    const DEFAULT_PALETTE = ["#3b82f6", "#10b981", "#f59e0b", "#8b5cf6", "#ec4899", "#06b6d4"];
    const HEX_RE = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/;

    const CLIENT_CSS = [
      ".mg-settings{max-width:760px;color:var(--dsw-alias-label-primary,#1f2329);font-size:14px;line-height:22px;padding-bottom:24px}",
      ".mg-title{font-size:16px;font-weight:600;margin:0 0 4px}",
      ".mg-desc{color:var(--dsw-alias-label-secondary,#646a73);font-size:13px;margin:0 0 16px}",
      ".mg-card{border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.06));background:var(--dsw-alias-bg-layer-1,#fff);border-radius:12px;padding:14px 16px;margin-bottom:12px}",
      ".mg-card-title{font-size:13px;font-weight:600;margin:0 0 2px}",
      ".mg-card-desc{font-size:12px;color:var(--dsw-alias-label-tertiary,#8f959e);margin:0 0 10px}",
      ".mg-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:8px 0}",
      ".mg-row+.mg-row{border-top:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.05))}",
      ".mg-row-label{min-width:0}",
      ".mg-row-name{font-size:13px}",
      ".mg-row-hint{font-size:12px;color:var(--dsw-alias-label-tertiary,#8f959e);margin-top:2px}",
      ".mg-row-control{flex:none;display:flex;align-items:center;gap:8px}",
      ".mg-switch{position:relative;width:36px;height:20px;border-radius:10px;border:none;padding:0;cursor:pointer;background:var(--dsw-alias-fill-l2,rgba(0,0,0,.12));transition:background .15s}",
      ".mg-switch[aria-checked=true]{background:var(--dsw-alias-brand-primary,#4d6bfe)}",
      ".mg-switch:after{content:'';position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .15s;box-shadow:0 1px 2px rgba(0,0,0,.2)}",
      ".mg-switch[aria-checked=true]:after{transform:translateX(16px)}",
      ".mg-switch:disabled{opacity:.5;cursor:default}",
      ".mg-seg{display:inline-flex;padding:2px;border-radius:8px;background:var(--dsw-alias-fill-l1,rgba(0,0,0,.05));gap:2px}",
      ".mg-seg button{border:none;background:transparent;padding:4px 10px;border-radius:6px;font-size:12px;cursor:pointer;color:var(--dsw-alias-label-secondary,#646a73);font-family:inherit}",
      ".mg-seg button[aria-checked=true]{background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1f2329);box-shadow:0 1px 2px rgba(0,0,0,.08);font-weight:500}",
      ".mg-slider{width:150px;accent-color:var(--dsw-alias-brand-primary,#4d6bfe)}",
      ".mg-slider:disabled{opacity:.4}",
      ".mg-value{font-variant-numeric:tabular-nums;font-size:12px;color:var(--dsw-alias-label-secondary,#646a73);min-width:52px;text-align:right}",
      ".mg-select{height:28px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.12));background:var(--dsw-alias-bg-layer-1,#fff);color:inherit;padding:0 8px;font-size:12px;font-family:inherit}",
      ".mg-color{display:flex;align-items:center;gap:8px}",
      ".mg-color input[type=color]{width:28px;height:28px;padding:0;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.12));border-radius:8px;background:transparent;cursor:pointer}",
      ".mg-hex{width:82px;height:28px;box-sizing:border-box;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.12));background:transparent;color:inherit;padding:0 8px;font-size:12px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;text-transform:lowercase}",
      ".mg-hex:focus{outline:none;border-color:var(--dsw-alias-brand-primary,#4d6bfe)}",
      ".mg-hex[aria-invalid=true]{border-color:var(--dsw-alias-state-error-primary,#e5484d)}",
      ".mg-palette{display:flex;flex-direction:column;gap:6px;margin-top:6px}",
      ".mg-palette-row{display:flex;align-items:center;gap:8px}",
      ".mg-palette-index{width:70px;font-size:12px;color:var(--dsw-alias-label-secondary,#646a73);flex:none}",
      ".mg-icon-btn{width:26px;height:26px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.12));background:transparent;color:var(--dsw-alias-label-secondary,#646a73);cursor:pointer;font-size:14px;line-height:1;display:inline-flex;align-items:center;justify-content:center;padding:0}",
      ".mg-icon-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05))}",
      ".mg-icon-btn:disabled{opacity:.4;cursor:default}",
      ".mg-link-btn{border:none;background:transparent;color:var(--dsw-alias-brand-primary,#4d6bfe);font-size:12px;cursor:pointer;padding:4px 6px;border-radius:6px;font-family:inherit}",
      ".mg-link-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05))}",
      ".mg-link-btn:disabled{opacity:.4;cursor:default}",
      ".mg-preview{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-top:8px;padding:8px;border-radius:10px;background:var(--dsw-alias-bg-layer-2,#f5f6f7)}",
      ".mg-preview-group{border-radius:8px;padding:6px 8px;border:1px solid transparent}",
      ".mg-preview-heading{font-size:11px;color:var(--dsw-alias-label-secondary,#646a73);margin-bottom:4px}",
      ".mg-preview-item{font-size:12px;padding:4px 6px;border-radius:6px;background:var(--dsw-alias-bg-layer-1,#fff);border:1px solid var(--dsw-alias-border-l1,rgba(0,0,0,.06));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".mg-footer{display:flex;align-items:center;gap:10px;margin-top:14px;flex-wrap:wrap}",
      ".mg-btn{height:30px;padding:0 12px;border-radius:8px;font-size:13px;font-family:inherit;cursor:pointer;border:1px solid var(--dsw-alias-border-l2,rgba(0,0,0,.12));background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#1f2329)}",
      ".mg-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(0,0,0,.05))}",
      ".mg-btn:disabled{opacity:.5;cursor:default}",
      ".mg-btn-primary{border-color:transparent;background:var(--dsw-alias-brand-primary,#4d6bfe);color:#fff}",
      ".mg-btn-primary:hover{background:var(--dsw-alias-button-primary-hover,#3f5be0)}",
      ".mg-status{font-size:12px;color:var(--dsw-alias-label-tertiary,#8f959e);flex:1;min-width:0}",
      ".mg-status[data-kind=ok]{color:var(--dsw-alias-state-success-primary,#12a150)}",
      ".mg-status[data-kind=error]{color:var(--dsw-alias-state-error-primary,#e5484d)}",
      ".mg-dirty{font-size:12px;color:var(--dsw-alias-state-warn-primary,#d97706)}",
      ".mg-loading{padding:24px;color:var(--dsw-alias-label-tertiary,#8f959e);font-size:13px}",
    ].join("");

    function ensureClientCss() {
      if (typeof document === "undefined" || !document.head) return;
      if (document.getElementById(CLIENT_STYLE_ID)) return;
      const tag = document.createElement("style");
      tag.id = CLIENT_STYLE_ID;
      tag.setAttribute("data-plugin", "dsh-model-grid");
      tag.textContent = CLIENT_CSS;
      document.head.appendChild(tag);
    }

    // The host injects our stylesheet as a bare <style> in <head> (no id).
    // Editing that node in place replaces the boot CSS instead of stacking a
    // second sheet on top of it, so a live change (e.g. palette -> single)
    // can never lose a specificity fight against stale rules.
    const HOST_STYLE_MARKER = "dsh-model-grid — generated from config";
    const DISABLED_CSS = "/* dsh-model-grid — generated from config (disabled) */";

    function findHostStyle() {
      const styles = Array.from(document.querySelectorAll("style"));
      return styles.find(
        (tag) =>
          tag.id !== CLIENT_STYLE_ID &&
          tag.id !== LIVE_STYLE_ID &&
          (tag.textContent || "").indexOf(HOST_STYLE_MARKER) !== -1,
      );
    }

    function applyLiveCss(css) {
      if (typeof document === "undefined" || !document.head) return;
      const host = findHostStyle();
      const live = document.getElementById(LIVE_STYLE_ID);
      if (host) {
        const text = css || DISABLED_CSS;
        if (host.textContent !== text) host.textContent = text;
        if (live) live.textContent = "";
        setCollapseEnabled(!!css && css.indexOf("data-mg-collapsed") !== -1);
        return;
      }
      if (!css) {
        if (live) live.textContent = "";
        setCollapseEnabled(false);
        return;
      }
      let tag = live;
      if (!tag) {
        tag = document.createElement("style");
        tag.id = LIVE_STYLE_ID;
        tag.setAttribute("data-plugin", "dsh-model-grid");
        document.head.appendChild(tag);
      }
      tag.textContent = css;
      setCollapseEnabled(css.indexOf("data-mg-collapsed") !== -1);
    }

    const COLLAPSE_KEY = "dsh-model-grid:collapsed:v1";
    const GROUP_SELECTOR = "[data-menu-group],.dsh-peakrate-ms-group";
    let collapseEnabled = true;
    let collapseSet = null;
    let collapseSync = null;

    function readCollapsed() {
      try {
        const raw = window.localStorage.getItem(COLLAPSE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return new Set(
          Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [],
        );
      } catch (error) {
        return new Set();
      }
    }

    function writeCollapsed(set) {
      try {
        window.localStorage.setItem(COLLAPSE_KEY, JSON.stringify(Array.from(set)));
      } catch (error) {
        // storage can be unavailable (private mode, quota); collapsing still works for this session
      }
    }

    function groupHeading(group) {
      if (!group || !group.children) return null;
      const children = Array.from(group.children);
      if (group.matches && group.matches("[data-menu-group]")) {
        return (
          children.find((child) => child.hasAttribute && child.hasAttribute("data-menu-group-heading")) ||
          null
        );
      }
      return (
        children.find(
          (child) => child.classList && child.classList.contains("dsh-peakrate-ms-groupTitle"),
        ) || null
      );
    }

    function groupKey(group) {
      const heading = groupHeading(group);
      return heading ? (heading.textContent || "").trim() : "";
    }

    function applyCollapsed(group, collapsedSet) {
      const key = groupKey(group);
      const collapsed = key !== "" && collapsedSet.has(key);
      const flag = collapsed ? "true" : "false";
      const expanded = collapsed ? "false" : "true";
      if (group.getAttribute("data-mg-collapsed") !== flag) {
        group.setAttribute("data-mg-collapsed", flag);
      }
      const heading = groupHeading(group);
      if (!heading) return;
      if (heading.getAttribute("aria-expanded") !== expanded) {
        heading.setAttribute("aria-expanded", expanded);
      }
      if (heading.getAttribute("role") !== "button") heading.setAttribute("role", "button");
      if (heading.getAttribute("tabindex") !== "0") heading.setAttribute("tabindex", "0");
    }

    function clearCollapseMarks() {
      const groups = document.querySelectorAll(GROUP_SELECTOR);
      for (let i = 0; i < groups.length; i += 1) {
        const group = groups[i];
        if (group.hasAttribute("data-mg-collapsed")) group.removeAttribute("data-mg-collapsed");
        const heading = groupHeading(group);
        if (!heading) continue;
        if (heading.hasAttribute("aria-expanded")) heading.removeAttribute("aria-expanded");
        if (heading.hasAttribute("role")) heading.removeAttribute("role");
        if (heading.hasAttribute("tabindex")) heading.removeAttribute("tabindex");
      }
    }

    function setCollapseEnabled(enabled) {
      const next = !!enabled;
      if (next === collapseEnabled) return;
      collapseEnabled = next;
      if (!collapseEnabled) {
        if (collapseSet) collapseSet.clear();
        try {
          window.localStorage.removeItem(COLLAPSE_KEY);
        } catch (error) {
          // storage can be unavailable; nothing to clear
        }
        clearCollapseMarks();
      } else if (collapseSync) {
        collapseSet = readCollapsed();
        collapseSync();
      }
    }

    function setupCollapsible() {
      if (typeof document === "undefined" || !document.documentElement) return;
      if (document.documentElement.hasAttribute("data-mg-collapse-ready")) return;
      document.documentElement.setAttribute("data-mg-collapse-ready", "true");

      // The injected stylesheet is the source of truth: collapse rules only
      // exist when the "collapsible" config option is on.
      const host = findHostStyle();
      collapseEnabled = !host || (host.textContent || "").indexOf("data-mg-collapsed") !== -1;
      collapseSet = readCollapsed();
      let scheduled = false;
      const syncAll = () => {
        scheduled = false;
        if (!collapseEnabled) {
          clearCollapseMarks();
          return;
        }
        const groups = document.querySelectorAll(GROUP_SELECTOR);
        for (let i = 0; i < groups.length; i += 1) applyCollapsed(groups[i], collapseSet);
      };
      collapseSync = syncAll;
      const schedule = () => {
        if (scheduled) return;
        scheduled = true;
        window.setTimeout(syncAll, 0);
      };

      const toggleHeading = (heading) => {
        if (!collapseEnabled) return false;
        if (!heading || !heading.parentElement) return false;
        const group = heading.parentElement;
        if (!group.matches || !group.matches(GROUP_SELECTOR)) return false;
        if (groupHeading(group) !== heading) return false;
        const key = groupKey(group);
        if (!key) return false;
        if (collapseSet.has(key)) collapseSet.delete(key);
        else collapseSet.add(key);
        writeCollapsed(collapseSet);
        syncAll();
        return true;
      };

      const onClick = (event) => {
        const target = event.target;
        if (!target || target.nodeType !== 1 || !target.closest) return;
        const heading = target.closest("[data-menu-group-heading],.dsh-peakrate-ms-groupTitle");
        if (!heading) return;
        toggleHeading(heading);
      };

      const onKeyDown = (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        const target = event.target;
        if (
          !target ||
          target.nodeType !== 1 ||
          !target.matches ||
          !target.matches("[data-menu-group-heading],.dsh-peakrate-ms-groupTitle")
        ) {
          return;
        }
        if (toggleHeading(target)) event.preventDefault();
      };

      document.addEventListener("click", onClick, true);
      document.addEventListener("keydown", onKeyDown, true);
      if (typeof MutationObserver === "function") {
        const observer = new MutationObserver((records) => {
          for (let i = 0; i < records.length; i += 1) {
            const added = records[i].addedNodes;
            for (let j = 0; j < added.length; j += 1) {
              if (added[j].nodeType === 1) {
                schedule();
                return;
              }
            }
          }
        });
        observer.observe(document.documentElement, { childList: true, subtree: true });
      }
      syncAll();
    }

    function normalizeHex(value, fallback) {
      if (typeof value !== "string") return fallback === undefined ? null : fallback;
      const raw = value.trim().toLowerCase();
      if (!HEX_RE.test(raw)) return fallback === undefined ? null : fallback;
      if (raw.length === 4) {
        return "#" + raw[1] + raw[1] + raw[2] + raw[2] + raw[3] + raw[3];
      }
      return raw;
    }

    function hexToRgb(hex) {
      const c = normalizeHex(hex, "#000000");
      return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
    }

    function randomHex(existing) {
      for (let attempt = 0; attempt < 20; attempt += 1) {
        let out = "#";
        for (let i = 0; i < 6; i += 1) out += "0123456789abcdef"[Math.floor(Math.random() * 16)];
        if (!existing.includes(out)) return out;
      }
      return "#64748b";
    }

    function ColorField(props) {
      const value = props.value;
      const onChange = props.onChange;
      const label = props.label || "颜色";
      const [text, setText] = useState(value);
      const selfChange = useRef(false);

      useEffect(() => {
        if (selfChange.current) {
          selfChange.current = false;
          return;
        }
        setText(value);
      }, [value]);

      return h(
        "div",
        { className: "mg-color" },
        h("input", {
          type: "color",
          value: normalizeHex(value, "#000000"),
          "aria-label": label,
          onChange: (event) => {
            const next = normalizeHex(event.target.value, null);
            if (next && next !== value) onChange(next);
          },
        }),
        h("input", {
          type: "text",
          className: "mg-hex",
          value: text,
          spellCheck: false,
          "aria-label": label + " 十六进制色值",
          "aria-invalid": normalizeHex(text, null) === null ? "true" : undefined,
          onChange: (event) => {
            const raw = event.target.value;
            setText(raw);
            const next = normalizeHex(raw, null);
            if (next && next !== value) {
              selfChange.current = true;
              onChange(next);
            }
          },
          onBlur: () => {
            const next = normalizeHex(text, null);
            setText(next || value);
          },
          onKeyDown: (event) => {
            if (event.key === "Enter") {
              const next = normalizeHex(text, null);
              setText(next || value);
              event.currentTarget.blur();
            }
          },
        }),
      );
    }

    function Switch(props) {
      return h("button", {
        type: "button",
        role: "switch",
        className: "mg-switch",
        "aria-checked": props.checked ? "true" : "false",
        "aria-label": props.label,
        disabled: props.disabled,
        onClick: () => props.onChange(!props.checked),
      });
    }

    function Segmented(props) {
      return h(
        "div",
        { className: "mg-seg", role: "radiogroup", "aria-label": props.label },
        props.options.map((option) =>
          h(
            "button",
            {
              key: option.value,
              type: "button",
              role: "radio",
              "aria-checked": props.value === option.value ? "true" : "false",
              onClick: () => props.onChange(option.value),
            },
            option.label,
          ),
        ),
      );
    }

    function Row(props) {
      return h(
        "div",
        { className: "mg-row" },
        h(
          "div",
          { className: "mg-row-label" },
          h("div", { className: "mg-row-name" }, props.name),
          props.hint ? h("div", { className: "mg-row-hint" }, props.hint) : null,
        ),
        h("div", { className: "mg-row-control" }, props.children),
      );
    }

    function Slider(props) {
      return h(
        React.Fragment,
        null,
        h("input", {
          type: "range",
          className: "mg-slider",
          min: props.min,
          max: props.max,
          step: props.step,
          value: props.value,
          disabled: props.disabled,
          "aria-label": props.label,
          onChange: (event) => props.onChange(Number.parseFloat(event.target.value)),
        }),
        h("span", { className: "mg-value" }, props.display),
      );
    }

    function Preview(props) {
      const config = props.config;
      const alpha = Number(config.tintAlpha) || 0;
      const borderAlpha = Math.min(1, alpha * 2.5);
      const colors = config.colorMode === "single" ? [config.singleColor] : config.palette;
      const names = ["七牛云", "商汤", "WorkBuddy", "其他供应商"];
      return h(
        "div",
        { className: "mg-preview" },
        names.map((name, index) => {
          const rgb = hexToRgb(colors[index % colors.length]);
          return h(
            "div",
            {
              key: name,
              className: "mg-preview-group",
              style: {
                background: "rgba(" + rgb[0] + ", " + rgb[1] + ", " + rgb[2] + ", " + alpha + ")",
                borderColor: "rgba(" + rgb[0] + ", " + rgb[1] + ", " + rgb[2] + ", " + borderAlpha + ")",
              },
            },
            h("div", { className: "mg-preview-heading" }, name),
            h("div", { className: "mg-preview-item" }, "模型 A"),
            h("div", { className: "mg-preview-item", style: { marginTop: "4px" } }, "模型 B"),
          );
        }),
      );
    }

    function ModelGridSettings() {
      const [saved, setSaved] = useState(null);
      const [draft, setDraft] = useState(null);
      const [loadError, setLoadError] = useState("");
      const [status, setStatus] = useState({ kind: "idle", text: "" });
      const [busy, setBusy] = useState(false);
      const previewTimer = useRef(0);
      const previewSeq = useRef(0);
      const saveTimer = useRef(0);
      const saveSeq = useRef(0);
      const hydrated = useRef(false);

      const request = useCallback(async (payload) => {
        const response = await fetch(API, {
          method: "POST",
          credentials: "same-origin",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        let data = null;
        try {
          data = await response.json();
        } catch (error) {
          data = null;
        }
        if (!response.ok || !data || data.ok === false) {
          const message = data && data.message ? data.message : "请求失败（HTTP " + response.status + "）";
          throw new Error(message);
        }
        return data;
      }, []);

      const load = useCallback(async () => {
        setLoadError("");
        try {
          const data = await request({ op: "state" });
          setSaved(data.config);
          setDraft(data.config);
          setStatus({ kind: "idle", text: "" });
        } catch (error) {
          setLoadError(String(error && error.message ? error.message : error));
        }
      }, [request]);

      useEffect(() => {
        load();
      }, [load]);

      useEffect(() => {
        if (!draft) return undefined;
        const seq = ++previewSeq.current;
        window.clearTimeout(previewTimer.current);
        previewTimer.current = window.setTimeout(() => {
          request({ op: "preview", config: draft })
            .then((data) => {
              if (seq === previewSeq.current) applyLiveCss(data.css);
            })
            .catch(() => {});
        }, 60);
        return () => window.clearTimeout(previewTimer.current);
      }, [draft, request]);

      const applySaved = useCallback((data) => {
        previewSeq.current += 1;
        window.clearTimeout(previewTimer.current);
        window.clearTimeout(saveTimer.current);
        setSaved(data.config);
        setDraft(data.config);
        applyLiveCss(data.css);
      }, []);

      const persist = useCallback(
        (target, pendingText) => {
          const seq = ++saveSeq.current;
          setStatus({ kind: "saving", text: pendingText || "正在应用…" });
          request({ op: "set", config: target })
            .then((data) => {
              if (seq !== saveSeq.current) return;
              applySaved(data);
              setStatus({ kind: "ok", text: "已自动保存" });
            })
            .catch((error) => {
              if (seq !== saveSeq.current) return;
              setStatus({
                kind: "error",
                text: "自动保存失败：" + String(error && error.message ? error.message : error),
              });
            });
        },
        [request, applySaved],
      );

      // Auto-save: any edit is applied and written to the profile after a short
      // debounce, so there is no separate "save" step to forget.
      useEffect(() => {
        if (!draft) return undefined;
        if (!hydrated.current) {
          hydrated.current = true;
          return undefined;
        }
        if (JSON.stringify(draft) === JSON.stringify(saved)) return undefined;
        setStatus({ kind: "saving", text: "正在应用…" });
        const seq = ++saveSeq.current;
        window.clearTimeout(saveTimer.current);
        saveTimer.current = window.setTimeout(() => {
          if (seq !== saveSeq.current) return;
          persist(draft);
        }, 250);
        return () => window.clearTimeout(saveTimer.current);
      }, [draft, saved, persist]);

      const patch = useCallback((key, value) => {
        setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
        setStatus((prev) => (prev.kind === "ok" ? { kind: "idle", text: "" } : prev));
      }, []);

      const setPaletteColor = useCallback((index, color) => {
        setDraft((prev) => {
          if (!prev) return prev;
          const palette = prev.palette.slice();
          palette[index] = color;
          return { ...prev, palette };
        });
        setStatus((prev) => (prev.kind === "ok" ? { kind: "idle", text: "" } : prev));
      }, []);

      const removePaletteColor = useCallback((index) => {
        setDraft((prev) => {
          if (!prev || prev.palette.length <= 1) return prev;
          const palette = prev.palette.slice();
          palette.splice(index, 1);
          return { ...prev, palette };
        });
        setStatus((prev) => (prev.kind === "ok" ? { kind: "idle", text: "" } : prev));
      }, []);

      const addPaletteColor = useCallback(() => {
        setDraft((prev) => {
          if (!prev || prev.palette.length >= MAX_PALETTE) return prev;
          const unused = DEFAULT_PALETTE.find((color) => !prev.palette.includes(color));
          return { ...prev, palette: [...prev.palette, unused || randomHex(prev.palette)] };
        });
        setStatus((prev) => (prev.kind === "ok" ? { kind: "idle", text: "" } : prev));
      }, []);

      const resetPalette = useCallback(() => {
        setDraft((prev) => (prev ? { ...prev, palette: DEFAULT_PALETTE.slice() } : prev));
        setStatus((prev) => (prev.kind === "ok" ? { kind: "idle", text: "" } : prev));
      }, []);

      const retrySave = useCallback(() => {
        if (!draft || busy) return;
        persist(draft);
      }, [draft, busy, persist]);

      const reset = useCallback(async () => {
        if (busy) return;
        saveSeq.current += 1;
        window.clearTimeout(saveTimer.current);
        window.clearTimeout(previewTimer.current);
        previewSeq.current += 1;
        setBusy(true);
        setStatus({ kind: "saving", text: "恢复中…" });
        try {
          const data = await request({ op: "reset" });
          applySaved(data);
          setStatus({ kind: "ok", text: "已恢复默认值" });
        } catch (error) {
          setStatus({ kind: "error", text: "恢复失败：" + String(error && error.message ? error.message : error) });
        } finally {
          setBusy(false);
        }
      }, [busy, request, applySaved]);

      if (loadError) {
        return h(
          "div",
          { className: "mg-settings" },
          h("div", { className: "mg-title" }, "模型选择网格"),
          h("div", { className: "mg-desc" }, "设置界面通过本地 DSH 服务读写插件配置；当前连接没有可用的设置接口。"),
          h(
            "div",
            { className: "mg-card" },
            h(
              "div",
              { className: "mg-row" },
              h(
                "div",
                { className: "mg-row-label" },
                h("div", { className: "mg-row-name" }, "加载失败"),
                h("div", { className: "mg-row-hint" }, loadError),
              ),
              h(
                "div",
                { className: "mg-row-control" },
                h("button", { type: "button", className: "mg-btn", onClick: load }, "重试"),
              ),
            ),
          ),
        );
      }

      if (!draft || !saved) {
        return h("div", { className: "mg-settings" }, h("div", { className: "mg-loading" }, "正在加载模型网格设置…"));
      }

      const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
      const columnsOptions = [0, 1, 2, 3, 4, 5, 6, 7, 8];

      const layoutCard = h(
        "div",
        { className: "mg-card" },
        h("div", { className: "mg-card-title" }, "布局"),
        h("div", { className: "mg-card-desc" }, "控制模型选择弹窗的宽度、列数、卡片最小宽度与间距。"),
        h(
          Row,
          { name: "列数", hint: "自动按卡片最小宽度铺满；固定列数时忽略最小宽度。" },
          h(
            "select",
            {
              className: "mg-select",
              "aria-label": "列数",
              value: String(draft.columns),
              onChange: (event) => patch("columns", Number.parseInt(event.target.value, 10) || 0),
            },
            columnsOptions.map((value) =>
              h("option", { key: value, value: String(value) }, value === 0 ? "自动" : value + " 列"),
            ),
          ),
        ),
        h(
          Row,
          { name: "弹窗最大宽度", hint: "实际宽度不会超过窗口宽度。" },
          h(Slider, {
            min: 300,
            max: 1600,
            step: 10,
            value: draft.maxWidth,
            label: "弹窗最大宽度",
            display: draft.maxWidth + " px",
            onChange: (value) => patch("maxWidth", value),
          }),
        ),
        h(
          Row,
          { name: "卡片最小宽度", hint: "仅自动列数时生效。" },
          h(Slider, {
            min: 100,
            max: 400,
            step: 5,
            value: draft.minCardWidth,
            disabled: draft.columns >= 1,
            label: "卡片最小宽度",
            display: draft.minCardWidth + " px",
            onChange: (value) => patch("minCardWidth", value),
          }),
        ),
        h(
          Row,
          { name: "卡片间距" },
          h(Slider, {
            min: 0,
            max: 24,
            step: 1,
            value: draft.gap,
            label: "卡片间距",
            display: draft.gap + " px",
            onChange: (value) => patch("gap", value),
          }),
        ),
        h(
          Row,
          { name: "弹窗最大高度" },
          h(Slider, {
            min: 30,
            max: 100,
            step: 1,
            value: draft.maxHeightVh,
            label: "弹窗最大高度",
            display: draft.maxHeightVh + " %",
            onChange: (value) => patch("maxHeightVh", value),
          }),
        ),
        h(
          Row,
          { name: "隐藏价格倒计时", hint: "只在安装 dsh-peakrate 时生效。" },
          h(Switch, {
            checked: draft.hideCountdown,
            label: "隐藏价格倒计时",
            onChange: (value) => patch("hideCountdown", value),
          }),
        ),
        h(
          Row,
          { name: "供应商分组可收起", hint: "点击供应商标题收起或展开，状态记在当前浏览器里。" },
          h(Switch, {
            checked: draft.collapsible,
            label: "供应商分组可收起",
            onChange: (value) => patch("collapsible", value),
          }),
        ),
      );

      const paletteEditor =
        draft.colorMode === "single"
          ? h(
              Row,
              { name: "统一颜色", hint: "所有供应商共用这一个颜色。" },
              h(ColorField, {
                value: draft.singleColor,
                label: "统一颜色",
                onChange: (value) => patch("singleColor", value),
              }),
            )
          : h(
              "div",
              { style: { paddingTop: "8px" } },
              h(
                "div",
                { className: "mg-row-label", style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" } },
                h(
                  "div",
                  null,
                  h("div", { className: "mg-row-name" }, "供应商色板"),
                  h("div", { className: "mg-row-hint" }, "按供应商在菜单中出现的顺序依次取色，超过颜色数量后从头循环。"),
                ),
                h(
                  "button",
                  { type: "button", className: "mg-link-btn", onClick: resetPalette },
                  "恢复默认色板",
                ),
              ),
              h(
                "div",
                { className: "mg-palette" },
                draft.palette.map((color, index) =>
                  h(
                    "div",
                    { key: index, className: "mg-palette-row" },
                    h("span", { className: "mg-palette-index" }, "供应商 " + (index + 1)),
                    h(ColorField, {
                      value: color,
                      label: "供应商 " + (index + 1) + " 颜色",
                      onChange: (value) => setPaletteColor(index, value),
                    }),
                    h(
                      "button",
                      {
                        type: "button",
                        className: "mg-icon-btn",
                        "aria-label": "删除供应商 " + (index + 1) + " 的颜色",
                        title: "删除",
                        disabled: draft.palette.length <= 1,
                        onClick: () => removePaletteColor(index),
                      },
                      "×",
                    ),
                  ),
                ),
              ),
              h(
                "div",
                { style: { marginTop: "8px" } },
                h(
                  "button",
                  {
                    type: "button",
                    className: "mg-link-btn",
                    disabled: draft.palette.length >= MAX_PALETTE,
                    onClick: addPaletteColor,
                  },
                  "＋ 添加颜色",
                ),
                h("span", { className: "mg-row-hint" }, " 最多 " + MAX_PALETTE + " 种"),
              ),
            );

      const colorCard = h(
        "div",
        { className: "mg-card" },
        h("div", { className: "mg-card-title" }, "供应商配色"),
        h("div", { className: "mg-card-desc" }, "给不同供应商的卡片加一层浅色底和细边框，方便区分分组。"),
        h(
          Row,
          { name: "供应商卡片底色", hint: "关闭后恢复透明背景。" },
          h(Switch, {
            checked: draft.tintProviders,
            label: "供应商卡片底色",
            onChange: (value) => patch("tintProviders", value),
          }),
        ),
        h(
          Row,
          { name: "配色模式" },
          h(Segmented, {
            label: "配色模式",
            value: draft.colorMode,
            options: [
              { value: "palette", label: "每个供应商一个颜色" },
              { value: "single", label: "单个颜色" },
            ],
            onChange: (value) => patch("colorMode", value),
          }),
        ),
        h(
          "div",
          { style: draft.tintProviders ? undefined : { opacity: 0.5, pointerEvents: "none" } },
          paletteEditor,
          h(
            Row,
            { name: "底色浓度", hint: "悬停高亮会自动加深；0% 几乎透明，40% 很浓，8% 左右是清淡的区分度。" },
            h(Slider, {
              min: 0,
              max: 0.4,
              step: 0.01,
              value: draft.tintAlpha,
              label: "底色浓度",
              display: Math.round(draft.tintAlpha * 100) + " %",
              onChange: (value) => patch("tintAlpha", value),
            }),
          ),
          h(
            "div",
            { style: { paddingTop: "6px" } },
            h("div", { className: "mg-row-hint" }, "预览"),
            h(Preview, { config: draft }),
          ),
        ),
      );

      const miscCard = h(
        "div",
        { className: "mg-card" },
        h("div", { className: "mg-card-title" }, "插件"),
        h(
          Row,
          { name: "启用模型网格", hint: "关闭后模型选择弹窗恢复 DSH 默认样式。" },
          h(Switch, {
            checked: draft.enabled,
            label: "启用模型网格",
            onChange: (value) => patch("enabled", value),
          }),
        ),
      );

      return h(
        "div",
        { className: "mg-settings" },
        h("div", { className: "mg-title" }, "模型选择网格"),
        h("div", { className: "mg-desc" }, "把模型选择弹窗改成按供应商分组的卡片网格。改动会立即预览并自动保存到当前 profile，不需要手动保存。"),
        layoutCard,
        colorCard,
        miscCard,
        h(
          "div",
          { className: "mg-footer" },
          h("button", { type: "button", className: "mg-btn", disabled: busy, onClick: reset }, "恢复默认"),
          h(
            "span",
            { className: "mg-status", "data-kind": status.kind },
            status.text || (dirty ? "正在应用…" : "已自动保存"),
          ),
          status.kind === "error"
            ? h(
                "button",
                { type: "button", className: "mg-btn", disabled: busy, onClick: retrySave },
                "重试保存",
              )
            : null,
        ),
      );
    }

    return {
      inject: ["slots"],
      apply(ctx) {
        ensureClientCss();
        setupCollapsible();
        ctx.slots.inject("settings.section", () =>
          ctx.slots.register(
            {
              name: "settings.section",
              id: "model-grid",
              order: 30,
              label: () => "模型网格",
              inject: () => ({}),
            },
            ModelGridSettings,
          ),
        );
      },
    };
  },
});
