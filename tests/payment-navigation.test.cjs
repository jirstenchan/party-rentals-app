const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const ts = require("typescript");
const { StackRouter } = require("expo-router/build/react-navigation/routers/StackRouter");

const { outputText } = ts.transpileModule(
  readFileSync(require.resolve("../src/lib/payment-navigation.ts"), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS } },
);
const navigation = {};
new Function("exports", outputText)(navigation);
const ids = { reservationId: "reservation", reservationItemId: "item" };
const details = { pathname: "/booking/[id]", params: { id: "item", reservationId: "reservation" } };

// Exercise Expo's stack reducer with the Reservations tab represented by its URL.
function checkout(history) {
  const stack = StackRouter({});
  const actions = stack.actionCreators;
  let state = {
    key: "navigator:root",
    type: "stack",
    stale: false,
    routeNames: [...new Set([...history, "/reservations", "/payment-proof", "/booking/[id]"])],
    routes: history.map((name, index) => ({ name, key: name + ":" + index })),
    index: history.length - 1,
    routeKeySeq: history.length,
  };
  function dispatch(action) {
    state = stack.getStateForAction(state, action, { routeGetIdList: {}, routeParamList: {} }).state;
  }
  return {
    canDismiss: () => state.index > 0,
    dismissAll: () => dispatch(actions.popToTop()),
    replace: (href) => dispatch(actions.replace(href.pathname ?? href, href.params)),
    push: (href) => dispatch(actions.push(href.pathname, href.params)),
    back: () => dispatch({ type: "GO_BACK" }),
    routes: () => state.routes.map(({ name }) => name),
    params: () => state.routes[state.index].params,
  };
}

for (const review of ["/buy", "/tableBuy"]) {
  test(`Back after ${review} skips all checkout steps from the receipt and booking details`, () => {
    for (const viewReservation of [false, true]) {
      const router = checkout(["/home", "/event/[id]", "/venue-map/[id]", review, "/payment"]);
      navigation.finishPayment(router, ids, "receipt");
      assert.deepEqual(router.routes(), ["/reservations", "/payment-proof"]);
      assert.deepEqual(router.params(), ids);
      if (viewReservation) router.replace(details);
      router.back();
      assert.deepEqual(router.routes(), ["/reservations"]);
    }
  });
}

test("an already submitted payment opens its booking with a safe Back destination", () => {
  for (const history of [["/payment"], ["/reservations", "/my-tables", "/payment"],
    ["/reservations", "/booking/[id]", "/payment"]]) {
    const router = checkout(history);
    navigation.finishPayment(router, ids, "details");
    assert.deepEqual(router.routes(), ["/reservations", "/booking/[id]"]);
    assert.deepEqual(router.params(), details.params);
    router.back();
    assert.deepEqual(router.routes(), ["/reservations"]);
  }
});
