# Data and mem

::: tip You need this when
a [flow](/guides/flows) has to remember something between steps (a created record's name, who is signed in), needs credentials or other test data,
or the app keeps state in memory (a cart, a wizard, a selected row). A site whose pages are the same on every load doesn't.
:::

A run carries its data in **mem**: typed values that steps read and write by key. A credential, the item being added, the link read
out of an email.

```mermaid
graph LR
  D["--data / --input"] --> M[(mem)]
  S[mem stubs] --> M
  P["--replay runId"] --> M
  M --> B1[fill-username reads login.username]
  B2[extract-email-link writes mailpit.emailLink] --> M
```

## Declare keys

```ts
// src/states/checkout.mem-keys.ts
export const SaucedemoKeys = keys("saucedemo")<{
  credentials: { username: string; password: string }; // who signs in
  // the row add-to-cart acts on
  selectedItem: { id: string; name: string };
}>();
```

Each property is a key named `<namespace>.<field>` (`saucedemo.credentials`): the name `--data` and the [run log](/reference/run-log) use.

| In a Method | Does |
|---|---|
| `mem.get(SaucedemoKeys.credentials)` | the value, typed; throws when it isn't set |
| `mem.has(key)` · `mem.set(key, value)` | whether it is set · sets it (type-checked) |
| `requires: [SaucedemoKeys.credentials]` | the Method needs it from outside the flow |

A step's `requires` is checked before the browser opens, so a missing credential fails in milliseconds, naming the key. A key an
earlier step writes isn't in `requires`.

## Give values to a run

| From | How |
|---|---|
| the command line | `--data '{"saucedemo.credentials":{"username":"standard_user","password":"secret_sauce"}}'` |
| a mem stub | the fake value on the key, where it's declared (below) |
| a flow's input | `--input '{…}'` or `--input @cases.json` |
| a past run | `--replay <runId>` |
| the flow | `.set(key, value)` before the step that reads it |
| code | `new MemPage().set(a, 1)` before `flow.run(context, mem)` |

`--data` wins for a key it covers; a stub fills only what's left.

## Stubs

**Why they exist.** A flow that needs data (a login, an item, a name to type) has to be given it. Without stubs, every run means providing it by hand: `--data '{"saucedemo.credentials":{…}}'` on the command line, or the same JSON typed into [Studio](/guides/studio)'s form, for every flow, every time. That is slow for one flow and impossible for a regression run of fifty. A stub puts a sensible fake value on the key itself, once, so the flow simply runs: `waygraph test` plays the whole suite with no data to pass, and `--data` is only for the run that needs something different.

A stub is a fake value that lives on the key:

```ts
export const SaucedemoKeys = keys("saucedemo")<{
  credentials: { username: string; password: string };
}>({
  credentials: () => ({
    username: "standard_user",
    password: "secret_sauce",
  }),
});
```

A stub only fills what nothing else supplied, so `--data` and an [account](/guides/accounts)'s `mem` still win. A flow opts in with `map({ memStub: true })`, every flow from an Engine with `new Engine({ memStub: true })` (the scaffold does this),
or one command with `--mem-stub`. Waygraph loads every `*.mem-keys.ts` itself, so no flow imports one.

**Different every run: `unique`.** A constant fake value is right for a login but wrong for a flow that creates something: a signup with the same email, or an order with the same name, is refused the second time, so a regression run would pass once and fail forever after. A stub gets `{ unique }`, different
every run and every parallel worker, and the same for every stub within one run:

```ts
keys("signup")<{ email: string }>({
  email: ({ unique }) => `qa+${unique}@example.com`,
});
```

`waygraph check` warns when a Method that creates something (named `create-`, `signup-`, `register-`, or an [API Block](/guides/pages#the-pieces-under-a-page) that POSTs) requires only keys whose stubs return the same value every time.

## Rerun with the same data

Every run records what it was seeded with. `waygraph run signupFlow --replay 3f2a9c1e` plays it again with the same values, except those
made from `unique`, which are made new (the app would refuse the same signup twice).

## One flow, many cases

```ts
export const addItemFlow = engine
  .map({ as: StandardUser, input: SaucedemoKeys.selectedItem, memStub: true })
  .gotoPage(Inventory)
  .method(Inventory.do.addToCart);
```

```sh
waygraph run addItemFlow \
  --input '{"id":"sauce-labs-onesie","name":"Sauce Labs Onesie"}'
# an array: once per item
waygraph run addItemFlow --input @cases/items.json
```

## What earlier steps saw: `mem.trail`

Each step's page `read` is kept with the run, so a later step, on another page, can ask what an earlier one showed, with no key to
declare:

```ts
.method(Report.do.export, {
  expect: [
    Report.check("lists what we made", ({ rows }, mem) =>
      rows.includes(mem.trail.latest(Machines.read.lastCreated) ?? ""),
    ),
  ],
})
```

`mem.trail.latest(key)` and `first(key)` give the newest or first value any step saw; `at(step, key)`, `all(key)` and `changed(key)`
give more. It's typed by the page's read keys.

## States: what the application is

A key is a **state** when it is declared with `state(initial)`: a boolean (signed in) or one of a few words (a role). A page
`needs` states to be reachable; a Method or link `sets` them when it lands:

```ts
// in the keys: false until something sets it
signedIn: state(false),

// on the page: it can only be opened while signedIn
definePageBlock({
  checkpoint: "InventoryPage",
  needs: [SaucedemoKeys.signedIn],
  …
});

// on the link that signs out: following it sets signedIn to false
self.link({
  to: "LoginPage",
  click: MenuSel.logout,
  sets: [[SaucedemoKeys.signedIn, false]],
});
```

A run applies `sets` after a step lands and checks the page it landed on: opening a page that needs `signedIn` while signed out fails
the step, naming the state. `waygraph check` walks each flow and names a step that lands on a page whose state the flow isn't in,
before anything runs. In a flow with [panes](/guides/split-view#panes) each person has their own states. Studio draws a lock on a page and a switch per state.

## Mem is not what a page shows

Mem is what a flow is **given** or carries forward. What a page **shows** (the cart count, the rows of a table) is the page's
`read`, read from the page each time. Never store it as a stub.
