# Running flows

A [flow](/guides/flows) is plain TypeScript. Waygraph plays it in a few ways, and none of them changes the flow.

| Command | Does | Pick it when |
|---|---|---|
| `waygraph run <flow>` | plays one flow in one browser, headless; prints pass or fail | you are writing a flow, or want one result and a [run log](/reference/run-log) |
| `waygraph test` | plays every flow as a Playwright test: workers, retries, reports | CI, and "is everything still green?" |
| `waygraph demo <flow>` | plays one flow step by step in a browser, with captions and a Next button | you want to watch it, show it to someone, or record a narrated video |
| `waygraph studio` | opens your project in the browser: the pages, the flows, every run; plays a flow from a button | you want to see the whole project, or look at a failure |
| `waygraph auto`, `waygraph pilot` | you (or an agent) pick [Blocks](/guides/pages#the-pieces-under-a-page) by hand in a live browser | exploring an app, or driving it from an agent ([Agents](/guides/agents)) |
| `waygraph try demo` | plays saucedemo.com in a temporary folder | looking, before you install anything |

`waygraph check`, `map`, `list`, `info` and `typecheck` don't run flows. They read your project and warn about it.

## `run`

```sh
waygraph run homeCartFlow                  # one flow, by its export name
waygraph run src/flows/home/cart.flow.ts   # or by its file
# two flows in one browser, in order
waygraph run "loginFlow then shopFlow"
# every flow with a label, one after another, each its own run
waygraph run --label smoke
waygraph run homeCartFlow --non-headless --video   # watch it, and record it
```

- **Data:** `--data '{"user":"ada"}'` seeds mem. `--mem-stub` fills the keys nothing else gives from their stubs. `--replay <runId>` plays
  with what a past run was given ([Data and mem](/guides/data)).
- **`--no-expect`** plays each step's `verify` only, none of the expectations.
- **`--base-url <url>`** points the run at another address.
- Every run writes `.waygraph/runs/<runId>.jsonl`, one event per step: where it started, where it landed, what the page showed, and on a
  failure what the check wanted and saw. [Studio](/guides/studio) reads these.

## `test`

```sh
waygraph test                              # every flow, as Playwright tests
# the flows whose file or name matches
waygraph test -g checkout
waygraph test --label auth                 # the flows with a label
waygraph test --workers 4 --retries 2
waygraph test ui                           # Playwright's UI mode
waygraph test report                       # the last HTML report
waygraph test --env staging                # loads .env.staging
# your own Playwright spec files instead
waygraph test --specs
```

`waygraph test` builds Playwright's config from `config/waygraph.config.ts`, so a project has no `playwright.config.ts`.
A flow that needs a value nothing supplies is skipped, saying which one. Which flows a plain `waygraph test` plays, and how to
split them across environments: [Regression and parallel runs](/guides/regression).

## `demo`

`waygraph demo checkoutFlow` plays the flow in a browser with an overlay: each step is announced, the elements it checks get a
ring, and Next moves on. `--auto-next` moves on by itself, and `--video` records it. [Demo and recording](/guides/demo).

## Record a video

```sh
waygraph run checkoutFlow --video          # a recording of the run
waygraph demo checkoutFlow --video --auto-next   # a narrated one
waygraph run --label showcase --video      # one video per flow
```

A flow's `map({ video: "auth/{label}/{title}" })` says where its recording is saved. `waygraph test` records through Playwright's own
`use.video` setting.

## What one step does

([How a run happens](/guides/lifecycle) draws the whole life of a flow, from the command to the report.)

Every Block goes through the same phases, in this order:

| # | Phase | Asks |
|---|---|---|
| 1 | precondition | is the page ready for this step? |
| 2 | act | Playwright does the work: fill, click, request |
| 3 | observe, resolve | what happened, and which page are we on now? (only a Method that can land in several places) |
| 4 | states | do the shared states this step sets hold, and does the page it landed on need one? |
| 5 | verify | did the step arrive and take effect? Retried until the page settles |
| 6 | expect | what the scenario expects: read-only, all at once |
| 7 | read | what the page shows now (kept in the run log) |
| 8 | screenshot | a picture, when asked |

A failed check names the step, then what it wanted, what the page showed and where:

```text
save-machine: check "text-equals(.toast, "Saved")" didn't pass
  wanted  "Saved" in .toast
  saw     "Name is required"
  on      /equipment/new ("Add equipment")
```

## A one-off, without a flow

To look at something, reproduce a bug or check one thing, you don't write a flow: play a page's steps from the command line.

```sh
# the pages, their moves, the accounts and the flows there already
waygraph context
waygraph run --as standard-user --mem-stub \
  --steps "Inventory, Inventory.do.addToCart, Cart"
# a Method with arguments
waygraph run --steps 'Registry, Registry.do.fillSearch("MCH-0111")'
# watch it
waygraph demo --steps "Login, Login.do.fillUsername"
```

The first name is the page to open, each later one a Method of a page, comma separated. It plays like a flow (a run log, a failure screenshot, an entry in Studio), and a name that isn't there says what the page has. `--as` starts signed in as an [account](/guides/accounts).

A one-off worth another go is kept outside the repo, and turned into a flow only when it earns one:

```sh
# kept in .waygraph/, not the repo
waygraph run --as standard-user --save add-one \
  --steps "Inventory, Inventory.do.addToCart"
# again
waygraph run --steps @add-one
waygraph scratch promote add-one --label cart \
  --title "Add one item" --description "Adds an item to the cart."
```

`promote` writes `src/flows/<page>/add-one.flow.ts` and asks for what a flow has to say about itself. `waygraph check` names two flows that play the same steps.

## Before the first step

The diagram of this, and of the cleanup after it, is in [How a run happens](/guides/lifecycle#one-flow-start-to-end).

Waygraph loads your project, plans the flow, and checks every key a step requires is supplied (a missing one fails before the
browser opens, naming it). The browser then opens, `given` preconditions play, a flow `as` an account signs in, and the steps run.
Cleanup (`.finally`, and the undo of each precondition) runs at the end, pass or fail. A file's top level runs once, when it is
imported: `definePageBlock(…)` builds a value. What a page's `do`, `expects` and `read` hold runs later, so pages and Methods can
import each other without a cycle.

## The world a flow runs in

A flow can set its time zone and network. They are put back when it ends, so an outage test doesn't leave the next flow offline:

```ts
engine.map({ timezone: "Asia/Tokyo" });
// or "fast-3g", "offline", { latencyMs, downloadKbps, uploadKbps }
engine.map({ network: { throttle: "slow-3g" } });
// or abort: true, delayMs: 3000
engine.map({ network: { faults: [{ url: "**/api/orders", status: 503 }] } });
```

### Why on the flow, and not in the Playwright config

- **Time zone.** Playwright's config has `use.timezoneId`, and it still works. It applies to every test in the project, though. One project mixes flows: most run in the normal zone on a normal network, one tests Tokyo time, one tests that checkout survives a 503 on `/api/orders`. A project-wide setting can't say that.
- **Throttling and faults.** Playwright has no config option for these, because they aren't browser settings: they need Chrome DevTools or request interception. `map({ network })` does that work for the flow, and puts it back when the flow ends.
- **A default for the project.** Set it in the config's `playwright` block, `playwright: { use: { timezoneId: "Europe/Berlin" } }`. A flow's `map({ timezone })` overrides it for that flow, and the default is back for the next one.

## In a spec of your own

A flow can run from a Playwright test; the test's `context` and `page` are the flow's:

```ts
test("a name with markup is shown as text", async ({ page, context }) => {
  await engine
    .map()
    .gotoPage(Lines)
    .method(Lines.do.search("<b>x</b>"))
    .run(context, new MemPage(), { page });
  await expect(page.locator("b")).toHaveCount(0);
});
```

Specs are for what a flow can't say. Everything else is a flow, so `waygraph test` runs it.

## In CI

```yaml
# the browser and its system packages
- run: npm ci && npx waygraph install --with-deps
# warnings only
- run: npx waygraph check
# exits 1 when a folder doesn't match its URL
- run: npx waygraph map
- run: npx waygraph test --workers 4 --reporter=html,json
```

Keep `.waygraph/runs/` as an artifact: a failed check's `wanted` and `saw` are on its `step:error`.
