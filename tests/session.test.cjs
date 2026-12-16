const assert = require("node:assert/strict");
const { test } = require("node:test");
const { authFixture, load } = require("./auth-fixture.cjs");

const user = { id: "guest", email_confirmed_at: "verified" };
const initial = { user, access_token: "old" };
const fresh = { user, access_token: "fresh" };

function setup(fetch = async () => ({ status: 401 })) {
  let emit;
  let subscriptions = 0;
  const logouts = [];
  const fixture = authFixture(fetch, initial, {
    onAuthStateChange(callback) {
      subscriptions++;
      emit = callback;
      return { data: { subscription: { unsubscribe() { subscriptions--; } } } };
    },
    async signOut(options) {
      logouts.push(options);
      emit("SIGNED_OUT", null);
    },
    async refreshSession() {
      emit("TOKEN_REFRESHED", fresh);
      return { data: { session: fresh } };
    },
  });
  const stop = fixture.store.subscribeSession(() => {});
  return { ...fixture, emit, logouts, stop, subscriptions: () => subscriptions };
}

test("all screens share one auth subscription and late initial reads cannot undo logout", () => {
  const { store, emit, stop, subscriptions } = setup();
  const values = [];
  const stopSecond = store.subscribeSession(() => values.push(store.sessionSnapshot()));
  assert.equal(subscriptions(), 1);
  assert.equal(store.sessionSnapshot(), undefined);
  emit("SIGNED_IN", initial);
  emit("TOKEN_REFRESHED", fresh);
  emit("SIGNED_OUT", null);
  emit("INITIAL_SESSION", initial);
  assert.deepEqual(values, [initial, fresh, null]);
  stopSecond();
  stop();
  assert.equal(subscriptions(), 0);
});

test("missing credentials clear Home, but a temporary session read error does not", async () => {
  const { auth, store, api, emit } = setup();
  emit("INITIAL_SESSION", initial);
  auth.getSession = async () => ({ data: { session: null }, error: new Error("offline") });
  await assert.rejects(api.authenticatedFetch("/feed"), /offline/);
  assert.equal(store.sessionSnapshot(), initial);
  auth.getSession = async () => ({ data: { session: null }, error: null });
  await assert.rejects(api.authenticatedFetch("/feed"), /sign in again/);
  assert.equal(store.sessionSnapshot(), null);
});

test("Home retries a rejected token once and stays signed in after refresh", async () => {
  const sent = [];
  const { api, emit, store, logouts } = setup(async (_, init) => {
    sent.push(init.headers.Authorization);
    return sent.length === 1 ? { status: 401 } : Response.json([]);
  });
  emit("INITIAL_SESSION", initial);
  const events = load("../src/lib/events-api.ts", { "@/lib/auth-fetch": api });
  assert.deepEqual(await events.fetchEvents("feed"), []);
  assert.deepEqual(sent, ["Bearer old", "Bearer fresh"]);
  assert.equal(store.sessionSnapshot(), fresh);
  assert.deepEqual(logouts, []);
});

test("revoked credentials sign out this device, temporary errors preserve the session", async () => {
  const { api, emit, auth, store, logouts } = setup();
  emit("INITIAL_SESSION", initial);
  auth.refreshSession = async () => ({ error: new Error("network unavailable") });
  await assert.rejects(api.authenticatedFetch("/feed"), /network unavailable/);
  assert.equal(store.sessionSnapshot(), initial);
  auth.refreshSession = async () => ({ error: { code: "refresh_token_not_found" } });
  await assert.rejects(api.authenticatedFetch("/feed"), /sign in again/);
  assert.deepEqual(logouts, [{ scope: "local" }]);
  assert.equal(store.sessionSnapshot(), null);
});

test("a delayed 401 cannot refresh or sign out a different account", async () => {
  const { auth, api, emit, logouts } = setup(async () => {
    const other = { user: { ...user, id: "another" }, access_token: "other" };
    auth.getSession = async () => ({ data: { session: other } });
    emit("SIGNED_IN", other);
    return { status: 401 };
  });
  auth.refreshSession = () => assert.fail("unexpected refresh");
  emit("INITIAL_SESSION", initial);
  await assert.rejects(api.authenticatedFetch("/feed"), /sign in again/);
  assert.deepEqual(logouts, []);
});

test("a rejected payment request is never automatically replayed", async () => {
  let sent = 0;
  const { api, emit } = setup(async () => {
    sent++;
    return { status: 401 };
  });
  emit("INITIAL_SESSION", initial);
  await assert.rejects(api.authenticatedFetch("/payments", { method: "POST" }), /try again/);
  assert.equal(sent, 1);
});

test("signed-out tabs redirect to login while an unresolved session waits", () => {
  let session;
  const { default: TabsLayout } = load("../src/app/(tabs)/_layout.tsx", {
    "@/components/app-tabs": { __esModule: true, default: "tabs" },
    "@/hooks/use-session": { useSession: () => session },
    "@/lib/notifications": {},
    "expo-router": { Redirect: "redirect" },
    react: { useEffect() {}, useEffectEvent: (effect) => effect },
  });
  assert.equal(TabsLayout(), null);
  session = initial;
  assert.equal(TabsLayout().type, "tabs");
  session = null;
  assert.equal(TabsLayout().props.href, "/login");
});

test("returning to the foreground restarts refresh and notices an empty session", async () => {
  const { auth, emit, store } = setup();
  emit("INITIAL_SESSION", initial);
  const calls = [];
  let cleanup;
  let update;
  const hooks = load("../src/hooks/use-session.ts", {
    react: { useEffect(effect) { cleanup = effect(); } },
    "react-native": {
      Platform: { OS: "android" },
      AppState: {
        currentState: "background",
        addEventListener(_, callback) {
          update = callback;
          return { remove: () => calls.push("remove") };
        },
      },
    },
    "@/lib/supabase": { supabase: { auth } },
    "@/lib/session": store,
  });
  auth.startAutoRefresh = () => calls.push("start");
  auth.stopAutoRefresh = () => calls.push("stop");
  auth.getSession = async () => ({ data: { session: null }, error: null });
  hooks.useSessionRefresh();
  update("active");
  await new Promise(setImmediate);
  assert.equal(store.sessionSnapshot(), null);
  cleanup();
  assert.deepEqual(calls, ["stop", "start", "remove", "stop"]);
});
