const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const ts = require("typescript");

function loadModule(file, dependencies) {
  const source = readFileSync(require.resolve(file), "utf8");
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const exports = {};
  new Function("exports", "require", code)(exports, (name) => {
    assert.ok(Object.hasOwn(dependencies, name), `Missing mock for ${name}`);
    return dependencies[name];
  });
  return exports;
}

test("saved events are scoped to each account and survive restarting the app", async () => {
  const values = new Map();
  const storage = {
    getItem: async (key) => values.get(key) ?? null,
    setItem: async (key, value) => values.set(key, value),
  };
  const dependencies = { "@react-native-async-storage/async-storage": storage };
  const { getSavedEventsStore } = loadModule("../src/lib/saved-events.ts", dependencies);
  const list = getSavedEventsStore("guest-one");
  assert.equal(list, getSavedEventsStore("guest-one"));

  await Promise.all([
    list.setSaved("first-event", true),
    list.setSaved("second-event", true),
    list.setSaved("first-event", false),
  ]);
  const restarted = loadModule("../src/lib/saved-events.ts", dependencies);
  const otherAccount = restarted.getSavedEventsStore("guest-two");
  const firstAccount = restarted.getSavedEventsStore("guest-one");
  await Promise.all([otherAccount.load(), firstAccount.load()]);

  assert.deepEqual(otherAccount.getSnapshot().ids, []);
  assert.deepEqual(firstAccount.getSnapshot().ids, ["second-event"]);
});

test("a failed save leaves the list consistent and later changes still work", async () => {
  let fail = true;
  const { getSavedEventsStore } = loadModule("../src/lib/saved-events.ts", {
    "@react-native-async-storage/async-storage": {
      getItem: async () => '["existing"]',
      setItem: async () => {
        if (fail) throw new Error("Storage offline");
      },
    },
  });
  const list = getSavedEventsStore("guest");
  await assert.rejects(list.setSaved("new", true), /Storage offline/);
  assert.deepEqual(list.getSnapshot().ids, ["existing"]);
  fail = false;
  await list.setSaved("new", true);
  assert.deepEqual(list.getSnapshot().ids, ["existing", "new"]);
});

test("published events stay visible until their end time", () => {
  const { isSaveableEvent } = loadModule("../src/hooks/use-event-start-clock.ts", {
    "expo-router": {},
    "react": {},
    "react-native": {},
  });
  const event = {
    startTime: "2026-12-01T12:00:00Z",
    endTime: "2026-12-01T14:00:00Z",
    status: "published",
  };
  const duringEvent = Date.parse("2026-12-01T13:00:00Z");
  assert.equal(isSaveableEvent(event, duringEvent), true);
  assert.equal(isSaveableEvent(event, Date.parse(event.endTime)), false);
  assert.equal(isSaveableEvent({ ...event, status: "cancelled" }, duringEvent), false);
  assert.equal(isSaveableEvent({ ...event, endTime: null }, duringEvent), false);
});
