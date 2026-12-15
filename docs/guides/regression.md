# Regression and parallel runs

::: tip You need this when
you run many flows and some can't pass on a shared environment (they need an empty database), or the run is too slow and you have
several copies of the app to spread it over. A small project plays everything with `waygraph test` and stops here.
:::

## Labels

A label groups flows. Declare the labels in the config, and put them on flows:

```ts
// config/waygraph.config.ts
labels: ["smoke", "empty-db", { name: "auth", flows: ["src/flows/auth/**"], description: "sign in and out" }],

// a flow
engine.map({ title: "Sign in", labels: ["auth", "smoke"] })
```

`new Engine(config)` types `map({ labels })` from that list, so a typo is a compile error and the editor completes the names. A
label with `{ name, flows }` also puts itself on flows by glob or export name.

```sh
waygraph test --label auth            # as tests, in parallel
waygraph run --label auth --video     # one after another, each its own run and video
waygraph demo --label showcase        # a demo of each, in order
waygraph list --label auth            # which flows
```

## Labels that sit under others, and labels that wait

A `/` in a label's name makes a path, like folders: `checkout/guest` is a kind of `checkout`. Picking `checkout` (`--label`,
`regression`) takes the flows of `checkout/guest` and `checkout/member` too. The names are plain strings, so each one completes in
the editor and a typo is a compile error.

`after` says what a label's flows wait for:

```ts
labels: [
  "smoke",
  "setup",
  { name: "checkout", after: "setup" },       // a flow labelled checkout/* starts once every setup flow has ended
  "checkout/guest",
  "checkout/member",                          // guest and member play at the same time
  { name: "reports", after: ["checkout", "setup"] },
],
```

- A child waits for what its parent waits for.
- A flow that waits is started with the others and waits for the flows it follows to end. It is not played when one of them didn't
  pass, and is listed as skipped with the flow that blocked it. Retries don't un-block: the first result of a flow counts.
- Only flows in this run count. `waygraph test --label reports` plays `reports` on its own, without waiting for flows it didn't pick.
- Flows that wait for nothing, and siblings, play in parallel. Over several environments a free one claims the next flow whose
  turn has come.
- `waygraph check` names a label that waits for one that doesn't exist, a loop between labels, and `a/b` without `a`.
- Waiting is about order only: each flow is its own process and mem isn't shared. A flow that needs what another made uses a
  [precondition](/guides/preconditions).

## Leave flows out of the full run

By default `waygraph test` plays every flow. Some can't be green on staging: they need an empty database, or rows seeded by hand. Label them and
exclude the label:

```ts
labels: ["empty-db", "smoke", "auth"],
regression: { exclude: ["empty-db"] },
```

A set has `include` (only flows with one of these labels) and `exclude` (not these; it wins). Name several sets for several
environments, `default` being the one a bare run uses:

```ts
regression: {
  default: { exclude: ["empty-db"] },
  nightly: { include: ["auth", "checkout"], exclude: ["flaky"] },
},
```

```sh
waygraph test                         # the default set
waygraph test --regression nightly    # another set
waygraph test --include smoke         # for this run only
waygraph test --exclude flaky,slow
waygraph test --label empty-db        # a label always plays its flows, even when excluded
waygraph test --all                   # everything
```

A flow a set leaves out is listed as skipped with why. `waygraph list`, the manifest and Studio mark it. `waygraph check` warns when a
set names a label no flow carries.

## See the plan first

```sh
waygraph test --plan                  # the lanes in time, what waits for what, what each flow needs; plays nothing
waygraph test --plan --label checkout # for a group
waygraph test --plan --json           # the same as data
```

It lays the flows over the workers (or the environments of a `baseUrl` list) the way the run would, sized by each flow's last time, and says for each flow what it follows (a label's `after`), the account it signs in as, the preconditions it is given, and any data nobody supplies: a flow that would be skipped for it. Studio draws the same lanes, planned and then as they happened ([Sequence](./studio#sequence)).

## Parallel over environments

`baseUrl` can be a list: several copies of the app, when your flows are independent and running 400 of them one by one is too slow.

```ts
baseUrl: ["http://env-a:3000", "http://env-b:3000", "http://env-c:3000", "http://env-d:3000"],
```

```sh
waygraph test                              # the flows spread over the four, one flow per environment at a time
waygraph run --label showcase --video      # recorded runs, four at once
waygraph test --base-url http://env-b:3000 # the whole run on one (a CI job per environment)
```

- **A string behaves as it always did.** With a list, `run`, `demo`, Pilot and Studio use the first.
- **A free environment takes the next flow.** An environment plays one flow at a time, and the moment it finishes it claims the
  next one it may play, longest first (by how long each took last time). A slow flow never leaves the others idle.
- **Pin a flow** to one environment: `map({ baseUrl: "http://env-d:3000" })`. It runs only there; on its own it goes there instead
  of the first. The URL is typed from the list, so a typo is a compile error. Add `exclusive: true` and the environment is
  reserved: only pinned flows go there, and the exclusive one runs alone.
- **An `exclusive` flow with no pin** plays alone in the whole pool, after everything else.
- **`--base-url`** beats the list and any pin.
- Each environment keeps its own saved sessions, `test-results-<host>` and `playwright-report-<host>`, and the run log names the host.
  In `waygraph test`, a flow another environment took shows as skipped ("played by another environment") in the report of the one that missed it.
- `webServer` starts the single address it names; over a list, name your running copies instead.

## Access tests

When pages say who may open them (`for`), `waygraph test` adds one test per account: signed in as it, each layout shows exactly the links
it is given and each page it isn't given turns it away ([Layouts and access](/guides/layouts)).
