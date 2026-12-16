# Regression and parallel runs

::: tip You need this when
you run many [flows](/guides/flows) and some can't pass on a shared environment (they need an empty database), or the run is too slow and you have
several copies of the app to spread it over. A small project plays everything with `waygraph test` and stops here.
:::

## Labels

A label groups flows. Declare the labels in the config, and put them on flows:

```ts
// config/waygraph.config.ts
labels: ([
  "smoke",
  "empty-db",
  {
    name: "auth",
    flows: ["src/flows/auth/**"],
    description: "sign in and out",
  },
],
  // a flow
  engine.map({ title: "Sign in", labels: ["auth", "smoke"] }));
```

`new Engine(config)` types `map({ labels })` from that list, so a typo is a compile error and the editor completes the names. A
label with `{ name, flows }` also puts itself on flows by glob or export name.

```sh
waygraph test --label auth            # as tests, in parallel
# one after another, each its own run and video
waygraph run --label auth --video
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
  // a flow labelled checkout/* starts once every setup flow has ended
  { name: "checkout", after: "setup" },
  "checkout/guest",
  // guest and member play at the same time
  "checkout/member",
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
- Waiting is about order only: each flow is its own process and [mem](/guides/data) isn't shared. A flow that needs what another made uses a
  [precondition](/guides/preconditions).

## Leave flows out of the full run

By default `waygraph test` plays every flow. Some can't be green on staging: they need an empty database, or rows seeded by hand. Say so on their label:

```ts
labels: ["smoke", "auth", { name: "empty-db", regression: false }],
```

A flow carrying `empty-db` (or a label beneath it) is left out of the full run: it shows as skipped, with why. `--label empty-db` plays it anyway.

```sh
# everything except what a label leaves out
waygraph test
# for this run only: just the flows with one of these labels
waygraph test --include smoke
# for this run only: not these (instead of the labels' own)
waygraph test --exclude flaky,slow
# a label always plays its flows, even when it leaves them out
waygraph test --label empty-db
waygraph test --all                   # everything
```

`--include` keeps only flows with one of its labels, then `--exclude` drops flows with one of its. A flow a label leaves out is marked in `waygraph list`, the manifest and [Studio](/guides/studio).

## See the plan first

```sh
# the lanes in time, what waits for what, what each flow needs; plays nothing
waygraph test --plan
waygraph test --plan --label checkout # for a group
waygraph test --plan --json           # the same as data
```

It lays the flows over the workers (or the environments of a `baseUrl` list) the way the run would, sized by each flow's last time, and says for each flow what it follows (a label's `after`), the [account](/guides/accounts) it signs in as, the preconditions it is given, and any data nobody supplies: a flow that would be skipped for it. Studio draws the same lanes, planned and then as they happened ([Sequence](./studio#sequence)).

## Parallel over environments

`baseUrl` can be a list: several copies of the app, when your flows are independent and running 400 of them one by one is too slow.

```ts
baseUrl: [
  "http://env-a:3000",
  "http://env-b:3000",
  "http://env-c:3000",
  "http://env-d:3000",
],
```

```sh
# the flows spread over the four, one flow per environment at a time
waygraph test
waygraph run --label showcase --video      # recorded runs, four at once
# the whole run on one (a CI job per environment)
waygraph test --base-url http://env-b:3000
```

- **A string behaves as it always did.** With a list, `run`, `demo`, [Pilot](/guides/agents) and Studio use the first.
- **A free environment takes the next flow.** An environment plays one flow at a time, and the moment it finishes it claims the
  next one it may play, longest first (by how long each took last time). A slow flow never leaves the others idle.
- **Pin a flow** to one environment: `map({ baseUrl: "http://env-d:3000" })`. It runs only there; on its own it goes there instead
  of the first. The URL is typed from the list, so a typo is a compile error. Add `exclusive: true` and the environment is
  reserved: only pinned flows go there, and the exclusive one runs alone.
- **An `exclusive` flow with no pin** plays alone in the whole pool, after everything else.
- **`--base-url`** beats the list and any pin.
- Each environment keeps its own saved sessions, `test-results-<host>` and `playwright-report-<host>`, and the [run log](/reference/run-log) names the host.
  In `waygraph test`, a flow another environment took shows as skipped ("played by another environment") in the report of the one that missed it.
- `webServer` starts the single address it names; over a list, name your running copies instead.

## Access tests

When pages say who may open them (`for`), `waygraph test` adds one test per account: signed in as it, each layout shows exactly the links
it is given and each page it isn't given turns it away ([Layouts and access](/guides/layouts)).
