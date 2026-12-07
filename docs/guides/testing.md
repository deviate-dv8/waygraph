# Testing

Every flow is already a test. `waygraph test` plays them all through Playwright's runner, with no spec files
to write. (A project with no flows, or one that names a spec file or passes `--specs`, runs its Playwright specs instead;
`--flows` still says "the flows" outright.)

```mermaid
graph LR
  F[src/flows/*.flow.ts] --> T[waygraph test --flows]
  T --> W[workers, retries]
  T --> V[video, traces]
  T --> H[HTML report]
  T --> J[--reporter=json]
```

## Commands

| Want | Command |
|---|---|
| every flow as a test | `npx waygraph test` |
| some of them | `npx waygraph test --flows -g checkout` (matches file or export name) |
| a group of them | `npx waygraph test --flows --label auth` (the config's [labels](#labels); `--label auth,smoke` for either) |
| in parallel, with retries | `npx waygraph test --flows --workers 4 --retries 2` |
| your own Playwright specs | `npx waygraph test --specs` (or name one: `waygraph test tests/a.spec.ts`; the rest goes to `playwright test`) |
| Playwright's UI mode | `npx waygraph test ui` |
| the last report | `npx waygraph test report` |
| one trace | `npx waygraph test show-trace <trace.zip>` |
| another environment | `npx waygraph test --flows --env staging` (loads `.env.staging`) |

Traces are kept for failures and the HTML report is on by default. Settings come from `config/waygraph.config.ts`
(`playwright: { workers, timeout, use }`): [Config](../reference/config).

## Labels

A label groups flows, so a group runs on its own. The config declares every label there is, as a list, and a flow carries its own on
`map({ labels })`; a flow can have several:

```ts
// config/waygraph.config.ts
labels: ["auth", "smoke", "empty-db"],

// a flow
engine.map({ title: "Sign in", labels: ["auth", "smoke"] })   // completes auth | smoke | empty-db
```

The labels are typed from the config: `new Engine(config)` makes `map({ labels })` and `regression` accept only the declared
names, so your editor completes them and a typo (`"smok"`) is a type error. Without `labels` in the config, any string is
accepted, as before.

A label that needs more than its name is an object in the same list: `flows` puts the label on flows from the config instead of from
each flow (a glob over their files, or a flow's export name), and `description` says what it means (`waygraph info` shows it). A
flow can still carry the label itself; both count, once.

```ts
labels: ["smoke", "empty-db", { name: "auth", flows: ["src/flows/auth/**", "logoutFlow"], description: "sign in and out" }],
```

```sh
npx waygraph run --label auth            # the auth flows, one after another, each as its own run (and its own video)
npx waygraph demo --label showcase       # the demo of each, in order
npx waygraph test --flows --label auth   # the auth flows as tests, in parallel
npx waygraph list --label auth           # which ones they are
```

`run --label` and `demo --label` play the flows with the label in file order, each in its own browser, so each records its own video
(`--video`, at its `map({ video })` key); a flow that fails doesn't stop the rest, and the exit code says if any did. A label picks
its flows whatever the [regression](#regression-which-flows-the-full-run-plays) set leaves out.

Each flow's test is tagged with its labels (`@auth`), so Playwright's UI mode and its reports filter by them too, and
the manifest and Waygraph Studio's Flows page show them. `waygraph check` warns about a label that covers no flow.

A flow can also name its own labels, next to its title and description: `engine.map({ title, description, labels: ["smoke"] })`. They join the config's, once each, so `--label` finds a flow by either.

## Regression: which flows the full run plays

`waygraph test` plays every flow, labelled or not. Some flows can't be green on a shared environment such as staging:
they need an empty database, rows seeded by hand, or any other precondition the environment doesn't promise. Declare the
labels in the config, label the flows, and tell the regression what to leave out, or what to keep:

```ts
// config/waygraph.config.ts
labels: ["empty-db", "db-seed", "smoke", "auth"],
regression: { exclude: ["empty-db", "db-seed"] },       // completes the declared labels

// src/flows/onboarding/signup.flow.ts
export const signupFlow = engine.map({ title: "Sign up a new tenant", labels: ["empty-db"] }).gotoPage(…)
```

A set has two lists, both optional: **`include`** keeps only flows carrying one of its labels, then **`exclude`** drops flows
carrying one of its (exclude wins). A flow with no label is in a set with no `include`. Name several sets to have a run per
environment; `default` is the one a bare run uses:

```ts
regression: {
  default: { exclude: ["empty-db", "db-seed"] },
  staging: { exclude: ["empty-db", "db-seed", "destructive"] },
  nightly: { include: ["auth", "checkout"], exclude: ["flaky"] },
},
```

```sh
npx waygraph test                              # the default set: the regression, expected green
npx waygraph test --regression nightly         # another set (WAYGRAPH_REGRESSION=nightly for CI)
npx waygraph test --include smoke              # for this run only: replace the set's include
npx waygraph test --exclude flaky,slow         # for this run only: replace the set's exclude
npx waygraph test --label empty-db             # run a label's flows (picking a label always plays them)
npx waygraph test --all                        # everything, whatever the set leaves out
```

- **Nothing set, nothing changes:** with no `regression` key every flow runs, as before.
- **Skipped, not hidden:** a flow the set leaves out is listed as skipped, with why and how to run it; `waygraph list`, the manifest
  and Waygraph Studio's Flows page mark it ("left out of the full run").
- **Any pick plays them:** `--label`, `--grep` and `--all` run the flow whatever the set says; `--grep-invert` alone doesn't,
  since nothing was picked.
- **Typed and checked:** the label names are completed in the editor and a typo is a type error; `--regression` names a set
  that exists or the run stops, listing them; `waygraph check` warns about a label a set names that no flow carries.

This is what makes a label more than a tag: it says what a flow needs, and the full run only claims what the environment can deliver.

## Parallel over environments

`baseUrl` in the config is one address, or a list: several clones of the app (a docker compose with four nodes), when the flows are
independent and 400 of them should not run one by one.

```ts
// config/waygraph.config.ts: the order matters
baseUrl: ["http://env-a:3000", "http://env-b:3000", "http://env-c:3000", "http://env-d:3000"],

// a flow that needs the clean environment
engine.map({ title: "Onboarding on an empty database", labels: ["empty-db"], baseUrl: "http://env-d:3000", exclusive: true })
```

```sh
waygraph test                        # every flow, spread over the four, one flow per environment at a time
waygraph run --label showcase --video   # the same for recorded runs: each flow its own run and video, four at once
waygraph test --base-url http://env-b:3000   # the whole run on one (a CI job per environment)
```

- **A string behaves as it always did.** With a list, `run`, `demo`, a Pilot session and Studio use the first; only `waygraph test`
  and `run --label` (not `demo --label`, which is watched) use them all.
- **A free environment takes the next flow.** An environment plays one flow at a time, so no clone ever runs two at once, and the moment
  one finishes it claims the next flow it may play: a slow flow never leaves the others idle, and a fast environment ends up with more.
  The longest flows (by how long each took last time) are claimed first, so the run ends sooner; earlier environments in the list are
  asked first. `waygraph test` does it by asking a small server in the process that started the run, so a flow another environment
  took shows as skipped ("played by another environment") in the report of the one that missed it.
- **Pin a flow** with `map({ baseUrl })`: it runs only there, and on its own it goes there instead of the first. The URL is typed from
  the list (a typo is a compile error); one the list doesn't name is an environment of its own, and `waygraph check` says so.
- **Share or reserve.** A pinned flow shares its environment: other flows go there too. A pinned flow that is `exclusive` reserves it:
  only pinned flows go there, the exclusive ones alone and last, and every other flow plays on the rest. An `exclusive` flow with no pin
  plays alone in the whole pool, after everything else, on the first environment.
- **`--base-url` beats everything:** the whole run goes to that one address, the flow's pin included.
- **Each environment keeps its own state:** saved sessions are per base URL, `test-results-<host>` and `playwright-report-<host>` are per
  environment, and the run log's `run:start` names the environment (Studio's Runs page shows it).
- **`webServer`** is for the single address it starts; over a list the environments already exist, so name your clones in the list.

## Which flows run, and how

| A flow that... | Gets |
|---|---|
| has `map({ device })` | that device's size (the config's `device` sets every test's browser: size, phone layout, touch) |
| needs a key a mem stub supplies | the stub's value |
| needs a key nothing supplies | skipped, with the key named |
| starts on a page it doesn't open (an episode meant to follow another) | skipped, with the reason |
| has `map({ exclusive: true })` | runs alone, after all the others (it changes data the rest read); `--label`, `--grep` and `--grep-invert` pick among them too, without running the others first |
| has `map({ expectedFailure })` | passes when it fails |
| is left out by the regression set (`regression`) | skipped in the full run, with why and how to run it ([Regression](#regression-which-flows-the-full-run-plays)) |

## Access tests

When the project says who's given what (`for`, on [layouts](./layouts)' links, Methods and Page Blocks), `waygraph test
--flows` adds one test per account after the flows: `access › planner`, tagged `@access @planner` (so `--grep @access`
runs only them). Signed in as the account, it opens a page each layout covers, by its address, and checks that the
layout shows exactly the links the account is given: a link it's given that isn't showing fails it, and so does one it
isn't given that shows (a menu that hides its links is opened first). Then it opens each page the account isn't given
and expects it not to open. An account that can't sign in is skipped, saying why.

```
access as planner:
  sidebar › reports shows, and planner isn't given it (#reports): add planner to its for, or hide it
```

## The world a flow runs in

A flow can set its time zone and network, and gets them put back when it ends, pass or fail, so an outage test doesn't
leave the next flow offline:

```ts
engine.map({ timezone: "Asia/Tokyo" })                                       // the page's clock (Chromium)
engine.map({ network: { throttle: "slow-3g" } })                             // or "fast-3g", { latencyMs, downloadKbps, uploadKbps }
engine.map({ network: { throttle: "offline" } })                             // every browser
engine.map({ network: { faults: [{ url: "**/api/orders", status: 503 }] } }) // or abort: true, delayMs: 3000
```

A fault answers matching requests instead of the server (`status`, `body`), fails them (`abort`), or holds them first
(`delayMs`).

## Tests that share things

| Shared | Use |
|---|---|
| one mail inbox | `claimOnce(name)`: true for the first caller on the machine, false after, so two workers never open the same email ([Mail](./mail)) |
| data one test creates | `unique` in its mem stubs ([Data](./data#different-every-run-unique)), and a `.finally` cleanup |
| a signed-in user | `map({ as: Account })`: signs in once per worker ([Flows](./flows#accounts)) |

## In a spec of your own

A project that keeps its specs in Playwright Test can run a flow, or a few steps of one, from a test. The test's `context`
(and its `page`, when it has one open) are the flow's: its fixtures, its `baseURL` and its saved session carry over.

```ts
import { test, expect } from "@playwright/test";
import { MemPage } from "waygraph";
import { engine } from "../config/waygraph.config.js";
import { LinesList } from "../src/map/(app)/lines/_page.block.js";

test("a name with markup is shown as text", async ({ page, context }) => {
  await engine
    .map()
    .gotoPage(LinesList)
    .method(LinesList.do.typeLinesSearch("<b>x</b>"), {          // the value is a param, written on the step
      settle: true,
      expect: [LinesList.check("only lines named with the markup", ({ rows }) => rows.every((r) => r.name.includes("<b>x</b>")))],
    })
    .run(context, new MemPage(), { page });
  await expect(page.locator("b")).toHaveCount(0);                // Playwright's own expect, on the page the flow drove
});
```

A flow written for `waygraph test --flows` runs the same way: `await checkoutFlow.run(context, mem)`. Mem is for what a run
carries (`new MemPage().set(Keys.user, marco)`, or `--data`); a value only one step uses is a param of its Method.

## Beyond the flows you wrote

| Command | Does |
|---|---|
| `npx waygraph traverse --parallel 4 --min-edge-coverage 80%` | walks every edge of the Block graph, writes `.waygraph-traverse/coverage.json`, exits 2 below the gate |
| `npx waygraph run checkoutFlow --all-branches` | plays every `.branch()` path |
| `WAYGRAPH_JSON=1 npx waygraph run checkoutFlow` | one JSON report on stdout (steps, timings, a failure screenshot) |

## In CI

```yaml
- run: npm ci && npx waygraph install --with-deps   # what the config requires, with the browsers' system packages
- run: npx waygraph check         # warnings only
- run: npx waygraph map           # exits 1 when a folder doesn't match its URL
- run: npx waygraph test --flows --workers 4 --reporter=html,json
```

Every run also leaves `.waygraph/runs/<runId>.jsonl` (one event per line), worth keeping as an artifact: a failed
check's `wanted` / `saw` is on its `step:error`.
