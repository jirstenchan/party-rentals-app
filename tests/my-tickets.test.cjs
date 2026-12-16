const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const ts = require("typescript");
const { authFixture } = require("./auth-fixture.cjs");

function loadReservationApi(fetch, session = { access_token: "guest-session" }) {
  const code = ts.transpileModule(
    readFileSync(require.resolve("../src/lib/reservation-api.ts"), "utf8"),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
  ).outputText;
  const api = {};
  new Function("exports", "require", "fetch", code)(
    api,
    (name) => {
      assert.equal(name, "@/lib/auth-fetch");
      return authFixture(fetch, session).api;
    },
    fetch,
  );
  return api;
}

test("My Tickets keeps ongoing events visible and moves tickets to history at the end time", async () => {
  const now = Date.parse("2026-11-26T12:00:00Z");
  const minute = 60_000;
  const row = (id, start, end, attributes = {}) => ({
    reservationItemId: id,
    reservationStatus: "Confirmed",
    itemType: "ticket",
    eventStartTime: new Date(now + start * minute).toISOString(),
    eventEndTime: new Date(now + end * minute).toISOString(),
    ...attributes,
  });
  const rows = [
    row("later", 60, 120),
    row("earlier-finish", -100, -20),
    row("next", 10, 50, { reservationStatus: "Pending" }),
    row("denied", 10, 50, { reservationStatus: "Denied" }),
    row("table", 10, 50, { itemType: "table" }),
    row("just-finished", -200, 0),
    row("ongoing", -90, 15),
  ];
  const api = loadReservationApi(async () => ({ ok: true, json: async () => ({ data: rows }) }));

  const tickets = await api.fetchMyTickets();
  const ids = (items) => items.map((item) => item.reservationItemId);
  const initial = api.groupReservationsByEventTime(tickets, now);
  assert.deepEqual(ids(initial.upcoming), ["ongoing", "next", "later"]);
  assert.deepEqual(ids(initial.history), ["just-finished", "earlier-finish"]);
  assert.equal(initial.nextEventEnd, now + 15 * minute);

  const atEnd = api.groupReservationsByEventTime(tickets, initial.nextEventEnd);
  assert.deepEqual(ids(atEnd.upcoming), ["next", "later"]);
  assert.deepEqual(ids(atEnd.history), ["ongoing", "just-finished", "earlier-finish"]);
});

test("ticket check-in sends the purchased ticket UUID and handles duplicate and invalid scans", async () => {
  const eventId = "7dd17a43-0010-4bfb-94f6-524aff9b864d";
  const itemId = "06aef25c-19a2-468d-b76b-86c93c16c2b7";
  const { signal } = new AbortController();
  const ticket = {
    attendeeName: "Sample Guest",
    ticketName: "General Admission",
    eventName: "Sample Event",
    scannedAt: "2026-12-08T10:00:00Z",
  };
  const responses = [
    new Response(JSON.stringify({ ...ticket, status: "checked_in" })),
    new Response(JSON.stringify({ ...ticket, status: "already_used" }), { status: 409 }),
    new Response(JSON.stringify({ status: "invalid_ticket" }), { status: 404 }),
    new Response("Service unavailable", { status: 503 }),
  ];
  const api = loadReservationApi(async (url, options) => {
    assert.equal(new URL(url).pathname, `/api/events/${eventId}/guests`);
    assert.equal(options.method, "POST");
    assert.equal(options.headers.Authorization, "Bearer host-session");
    assert.deepEqual(JSON.parse(options.body), { itemId });
    assert.equal(options.signal, signal);
    return responses.shift();
  }, { access_token: "host-session" });

  assert.deepEqual(await api.checkInTicket(eventId, itemId, signal), { ...ticket, status: "checked_in" });
  assert.deepEqual(await api.checkInTicket(eventId, itemId, signal), { ...ticket, status: "already_used" });
  assert.deepEqual(await api.checkInTicket(eventId, itemId, signal), { status: "invalid_ticket" });
  await assert.rejects(api.checkInTicket(eventId, itemId, signal), /Could not verify ticket/);
});

test("profile check-in sends only the ticket code and displays the event returned by the API", async () => {
  const itemId = "06aef25c-19a2-468d-b76b-86c93c16c2b7";
  const { signal } = new AbortController();
  const result = {
    status: "checked_in",
    attendeeName: "Sample Guest",
    ticketName: "General Admission",
    eventName: "Resolved Event",
    scannedAt: "2026-12-08T10:00:00Z",
  };
  const api = loadReservationApi(async (url, options) => {
    assert.equal(new URL(url).pathname, "/api/ticket/check-in");
    assert.equal(options.method, "POST");
    assert.equal(options.headers.Authorization, "Bearer host-session");
    assert.deepEqual(JSON.parse(options.body), { itemId });
    assert.equal(options.signal, signal);
    return Response.json(result);
  }, { access_token: "host-session" });

  assert.deepEqual(await api.checkInTicket(undefined, itemId, signal), result);
});

test("table history uses existing event end times when the tables endpoint omits them", async () => {
  const eventEndTime = "2026-11-26T12:00:00Z";
  const confirmed = {
    reservationItemId: "table-booking",
    reservationStatus: "Confirmed",
    eventId: "event-id",
    eventStartTime: "2026-11-26T10:00:00Z",
    guestNames: ["Guest one"],
  };
  const controller = new AbortController();
  const requests = [];
  const api = loadReservationApi(async (url, { signal }) => {
    assert.equal(signal, controller.signal);
    const { pathname, search } = new URL(url);
    requests.push(pathname + search);
    return {
      ok: true,
      json: async () => ({
        data: pathname === "/api/reservations/tables"
          ? [confirmed]
          : [{ eventId: "event-id", eventEndTime }],
      }),
    };
  });

  const [booking] = await api.fetchMyTableReservations(controller.signal);
  assert.deepEqual(booking, { ...confirmed, eventEndTime });
  const { upcoming, history } = api.groupReservationsByEventTime([booking], Date.parse(eventEndTime));
  assert.deepEqual(upcoming, []);
  assert.deepEqual(history, [booking]);

  assert.deepEqual(await api.fetchMyTableReservations(controller.signal, "table-booking"), [confirmed]);
  assert.deepEqual(requests, [
    "/api/reservations/tables",
    "/api/reservations?scope=mine",
    "/api/reservations/tables?reservationItemId=table-booking",
  ]);
});
