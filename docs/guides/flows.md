# Flows

A flow is a test: the pages it visits, in order, and what it expects on the way. You write it with `engine.map()`.

```ts
// src/flows/home/cart.flow.ts
import { engine } from "#config/waygraph.config";
import { HomePage } from "#map/(main)/(app_base)/home/_page.block";

export const homeCartFlow = engine
  .map({ title: "Shop: add, remove, clear", labels: ["shop"] })
  .gotoPage(HomePage)
  .method(HomePage.do.addItem, { expect: [HomePage.read.cartCount.is(1)] })
  .method(HomePage.do.clearCart);
```

The chain is the flow: there is no closing call. `export` it from a `*.flow.ts` file and `waygraph run`, `test` and `studio` all
find it. TypeScript checks every step starts where the last one ended, so a flow can't jump to a page it can't reach from
where it is.

## The steps

| Step | Does |
|---|---|
| `.gotoPage(page)` | opens a page of your app |
| `.method(page.do.x)` | does one thing on the page the flow is on |
| `.on(page, p => p.a().b())` | several Methods of one page in one call, each its own step |
| `.gotoExternal(page)` | opens a page of another site (a mail catcher, a REST client) |
| `.set(key, value)` | sets a mem key for the next steps ([Data and mem](/guides/data)) |
| `.steps(part)` | plays steps you wrote once and reuse in several flows |
| `.flow(sub)` | plays another flow's steps here, in the same browser |
| `.branch({ Tag: m => … })` | continues differently for each place the last step can land |
| `.finally(block)` | cleanup: runs at the end, pass or fail |

More steps exist for specific needs: `.refused()` ([Layouts and access](/guides/layouts#refused)), `map({ given })`
([Preconditions](/guides/preconditions)).

## What a step can say

The second argument tunes one step:

| Option | Does | Example |
|---|---|---|
| `expect` | what the scenario expects after this step | `{ expect: [HomePage.read.cartCount.is(1)] }` |
| `lands` | the outcome this flow is about, when a Method can land in several places | `{ lands: Inventory.checkpoint }` |
| `settle` | waits for a page that keeps changing (a debounced search) | `{ settle: true }` |
| `when` | plays the step only if it returns true | `{ when: (mem) => mem.has(Case.body) }` |
| `pace`, `ff` | demo speed, and fast-forwarding a step | `{ pace: "blitz" }` |

A step that lands somewhere other than `lands` fails: `"submit-login" landed on LoginPage, but this flow continues from InventoryPage`.

## What the scenario expects

`expect` takes checks that are true in this scenario: what a page shows (`HomePage.read.cartCount.is(1)`), a check you write
(`HomePage.check("two rows", ({ items }) => items.length === 2)`), or a named Expect Block. A step's expectations run together after its
own `verify` and report every one that failed. [Checks](/guides/checks) says how they differ from `verify`.

```ts
.method(Detail.do.confirmArchive, {
  expect: [
    ExpectArchivedToastBlock,                                         // named, reusable
    Machine.status.is("Archived"),                                    // what the page shows
    Machine.check("the machine we archived", ({ code }, mem) => code === mem.get(Keys.machine).code),
  ],
})
```

`{ expect: false }` drops a Method's own expectations for one step. `map({ expect: false })`, or `--no-expect`, plays only
`verify`.

## One Method, several inputs

When the scenario chooses a value, pass it as a parameter of the Method:

```ts
.method(Registry.do.fillSearch("MCH-0111"))
```

When the value has to be worked out from something earlier in the run, set it on the step before:

```ts
.set(Keys.search, (mem) => mem.get(Keys.downMachine).code)
.method(Registry.do.fillSearch)
```

For one flow run once per case (a list of items), see [Data and mem](/guides/data#one-flow-many-cases).

## Reuse steps

```ts
export const logDisruption = steps(DisruptionLog, (m) =>
  m.method(LogPage.do.selectMachine).method(LogPage.do.fillShiftStart).method(LogPage.do.submit),
);

engine.map().gotoPage(LogPage).steps(logDisruption).gotoPage(LogPage).steps(logDisruption);
```

A part is typed from the page it starts on, so it doesn't compile where it can't start. For signing in as a person, use an
[account](/guides/accounts) instead.

Give a part a name and Studio draws its steps as one folded block (click it to open the steps), and the run log says which steps belong to
it. The same part twice is two groups. A long flow reads as a handful of blocks:

```ts
export const signInAsShopper = steps("Sign in as the shopper", Login.checkpoint, (m) =>
  m.method(Login.do.fillUsername).method(Login.do.fillPassword).method(Login.do.submitLogin, { lands: Inventory.checkpoint }),
);
```

## Two possible outcomes

A Method that can end in two places (a login that works or fails) is followed with `lands` when the flow is about one outcome, or
with `.branch()` when it covers both:

```ts
.method(Login.do.submit, { lands: Inventory.checkpoint })        // fails if it lands anywhere else

.method(Login.do.submit)
.branch({ InventoryPage: (m) => m.gotoPage(Cart), LoginPage: null })   // every outcome named; null ends there
```

## What a flow says about itself

```ts
engine.map({
  title: "Sign in",                                          // the test's name and the demo's first slide
  description: "A standard user signs in and lands on the inventory.",
  labels: ["auth", "smoke"],                                 // groups: waygraph test --label auth
  ticket: "QA-12",
  owner: "web",
  video: "auth/{label}/{title}",                             // where --video saves it
});
```

`waygraph list`, the manifest and Studio show all of it, and `waygraph check` names the flows still without a description.
The `video` key works like an S3 key: tokens `{flow}`, `{title}`, `{label}`, `{date}`, `{time}`, `{pane}`; the last part is the file name;
a name already taken gets `-2`.

## Flow settings

`map({ … })` sets the flow up before its first step:

| Setting | Does |
|---|---|
| `as: Account` | starts signed in ([Accounts](/guides/accounts)) |
| `memStub: true` | fills the keys nothing else supplies from their stubs ([Data and mem](/guides/data)) |
| `input: Key` | the flow takes this key, once per case |
| `given: [Seed]` | preconditions played before the first step ([Preconditions](/guides/preconditions)) |
| `device: "mobile"` | the device it plays on: `desktop`, `tablet`, `mobile`, or `{ width, height }` |
| `baseUrl` | pins the flow to one environment ([Regression and parallel runs](/guides/regression)) |
| `exclusive: true` | `waygraph test` plays it alone, after the others |
| `sessionReset: true` | starts with fresh cookies and storage when it follows another flow |
| `expectedFailure: "why"` | the flow is meant to fail (a locked-out user); passes when it does |
| `timezone`, `network` | the world it runs in ([Running flows](/guides/running#the-world-a-flow-runs-in)) |
| `panes` | two people on screen at once ([Split view](/guides/split-view)) |
| `demoPace`, `highlightStyle`, `overlay` | how the demo looks ([Demo and recording](/guides/demo)) |

## Chain flows in the CLI

```sh
waygraph run "loginFlow then shopFlow"        # two flows in one browser, in order
```

A flow can also nest another with `.flow(sub, { reset: true })`; `reset` clears cookies and storage first, to start a second user fresh.
