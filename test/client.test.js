import test from "node:test";
import assert from "node:assert/strict";

test("client registers a settings.section entry", async () => {
  let loaded = null;
  globalThis.window = {
    __ModuleLoader__: {
      load(module) {
        loaded = module;
      },
    },
  };

  await import("../client.js?test=" + Date.now());
  assert.ok(loaded, "client module should call __ModuleLoader__.load");
  assert.equal(loaded.id, "dsh-model-grid");

  const reactStub = {
    createElement() {},
    Fragment: "fragment",
    useState() {},
    useEffect() {},
    useRef() {},
    useCallback() {},
  };
  const plugin = loaded.factory((name) => {
    if (name === "react") return reactStub;
    throw new Error("unexpected require: " + name);
  });

  assert.deepEqual(plugin.inject, ["slots"]);
  const registrations = [];
  const injected = [];
  const ctx = {
    slots: {
      inject(name, fn) {
        injected.push(name);
        fn();
      },
      register(meta, component) {
        registrations.push({ meta, component });
        return () => {};
      },
    },
  };
  plugin.apply(ctx);
  assert.deepEqual(injected, ["settings.section"]);
  assert.equal(registrations.length, 1);
  assert.equal(registrations[0].meta.name, "settings.section");
  assert.equal(registrations[0].meta.id, "model-grid");
  assert.equal(typeof registrations[0].meta.label(), "string");
  assert.equal(typeof registrations[0].component, "function");

  delete globalThis.window;
});
