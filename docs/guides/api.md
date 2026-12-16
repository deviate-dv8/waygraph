# API calls and network

::: tip You need this when
a test talks to the app's backend directly: to seed data, to check what the UI did, or to look at what the page requested. A site
that is only pages doesn't need it.
:::

## Call the API in a flow

An [API Block](/guides/pages#the-pieces-under-a-page) makes an HTTP request with no page, and lands on a Checkpoint (a page's name) like any step. It uses the browser's cookies, so a flow
that is signed in is signed in for the call too:

```ts
const OrderConfirmed = checkpoint("OrderConfirmed");
const OrderFailed = checkpoint("OrderFailed");

export const CheckOrderCreated = defineApiBlock({
  name: "check-order-created",
  from: Cart.checkpoint,
  to: [OrderConfirmed, OrderFailed],
  // shown in the demo's card
  method: "GET",
  call: ({ request }) => request.get("/api/orders/latest"),
  // r is { status, ok, body }
  resolve: (r) => (r.ok ? OrderConfirmed : OrderFailed),
});

engine.map({ as: StandardUser }).gotoPage(Cart).method(CheckOrderCreated);
```

An API Block with one `to` needs no `resolve`. Put API Blocks in `src/map/(main)/(api)/<resource>/`. To make data before a [flow](/guides/flows)
instead of in it, use a [precondition](/guides/preconditions) (a Given Block can call any API, and has an `undo`).

## What a page asked for

Every flow records the HTTP calls the app made while it ran: the page's own `fetch` and XHR, and your API Blocks. In a demo each
step's card lists them: the method, the route, the status in words (`201 Created`) and the time. Click a row for the request
beside the response, with a *Copy as cURL*. Credentials (`authorization`, cookies, fields named like a password or a token) are
masked. Calls to other sites are counted and left out.

- The calls fold like the todos: a few start open, many start folded under a header that says how many and how many failed. Click the header to open or fold them (the choice holds for the next steps). Past four calls the list has a **filter** (text, and a *failed* toggle). Folded, the card keeps to a third of the screen; opened, it grows upward over the page rather than squeezing the caption or the step panel, and the list scrolls.
- Hide it for a flow with `map({ overlay: { calls: false } })`, or for every demo with `demo.overlay.calls: false` in the config.
- The same calls are in the [run log](/reference/run-log) (`step:call`), and in [Studio](/guides/studio) on each run step and on a page's panel.

## Name and judge calls

```ts
// config/waygraph.config.ts
network: {
  // what the card calls a route
  names: { "POST /posts": "Seed the note" },
  thresholds: {
    slowMs: 1000,
    largeBytes: 100_000,
    chattyCalls: 10,
    nPlusOne: 4,
  },
},
```

```sh
# the same GET twice, one route asked with many ids (N+1),
# slow, large, uncached, failed
waygraph check --network latest
```

## Simulate a bad network

`map({ network: { throttle: "slow-3g" } })` and `map({ network: { faults: [{ url: "**/api/orders", status: 503 }] } })` slow the
network or answer matching requests with an error ([Running flows](/guides/running#the-world-a-flow-runs-in)).
