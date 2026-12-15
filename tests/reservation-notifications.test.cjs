const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const ts = require("typescript");

function loadTs(path, dependencies = {}) {
  const source = readFileSync(require.resolve(path), "utf8");
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const exports = {};
  new Function("exports", "require", output)(exports, (name) => dependencies[name]);
  return exports;
}

const { reservationNotificationRoute } = loadTs("../src/lib/reservation-notification.ts");
const data = {
  kind: "reservation-decision",
  recipientId: "guest",
  reservationId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  reservationItemId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
};

function notification(identifier, payload = data) {
  return {
    actionIdentifier: "default",
    notification: { request: { identifier, content: { data: payload } } },
  };
}

test("notification destinations only resolve for the recipient and valid reservation identifiers", () => {
  assert.deepEqual(reservationNotificationRoute(data, "guest"), {
    pathname: "/booking/[id]",
    params: { id: data.reservationItemId, reservationId: data.reservationId },
  });
  assert.equal(reservationNotificationRoute(data, "other"), null);
  assert.equal(reservationNotificationRoute(undefined, "guest"), null);
  assert.equal(reservationNotificationRoute({ ...data, reservationItemId: "/settings" }, "guest"), null);
  assert.equal(reservationNotificationRoute({ ...data, kind: "other" }, "guest"), null);
});

test("the app handles cold-start and later taps once the guest navigator is ready", () => {
  const pushes = [];
  let ready = false;
  let lastResponse = notification("cold");
  let listener;
  let cleanup;
  const { useReservationNotifications } = loadTs("../src/hooks/use-reservation-notifications.ts", {
    "@/lib/reservation-notification": { reservationNotificationRoute },
    "expo-notifications": {
      DEFAULT_ACTION_IDENTIFIER: "default",
      addNotificationResponseReceivedListener: (callback) => {
        listener = callback;
        return { remove: () => { listener = undefined; } };
      },
      getLastNotificationResponse: () => lastResponse,
      clearLastNotificationResponse: () => { lastResponse = null; },
    },
    "expo-router": {
      useRootNavigationState: () => ready ? { key: "root" } : undefined,
      useRouter: () => ({ push: (route) => pushes.push(route) }),
    },
    react: {
      useEffect: (begin) => { cleanup = begin(); },
      useRef: (current) => ({ current }),
    },
    "react-native": { Platform: { OS: "android" } },
  });

  useReservationNotifications("guest");
  assert.equal(pushes.length, 0);
  assert.ok(lastResponse);
  ready = true;
  useReservationNotifications("guest");
  assert.equal(pushes.length, 1);
  assert.equal(lastResponse, null);
  listener(notification("cold"));
  assert.equal(pushes.length, 1);
  listener(notification("wrong-guest", { ...data, recipientId: "other" }));
  assert.equal(pushes.length, 1);
  const laterData = { ...data, reservationItemId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" };
  listener(notification("later", laterData));
  assert.deepEqual(pushes[1], reservationNotificationRoute(laterData, "guest"));
  cleanup();
  assert.equal(listener, undefined);
});
