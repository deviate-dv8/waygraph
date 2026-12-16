# How a run happens

Read this once and the rest of the docs have a place to hang. It shows what happens, in order, from the command you type to the report: when your files are read, when a browser opens, when each piece you wrote runs, and where Playwright is.

## From a command to a flow

`waygraph test` is Playwright's test runner with your [flows](/guides/flows) as the tests. `run` and `demo` play one flow in a browser waygraph opens itself, with no test runner around it.

```mermaid
flowchart TD
  C["waygraph test"] --> E["Read config and .env"]
  E --> W["Start webServer if the config has one"]
  W --> PW["Playwright reads the config waygraph built"]
  PW --> P1["flows project: every flow, in parallel workers"]
  PW --> P2["flows-exclusive project: exclusive flows, one at a time, after"]
  P1 --> T["One Playwright test per flow"]
  P2 --> T
  T --> R["Report, traces, videos, .waygraph/runs/*.jsonl"]
```

| Command | Who opens the browser | What wraps the flow |
|---|---|---|
| `waygraph test` | Playwright, from its own `page` and `context` | workers, retries, `trace`, the HTML report |
| `waygraph run` | waygraph | nothing: a [run log](/reference/run-log), and a failure screenshot |
| `waygraph demo` | waygraph | the overlay: step panel, captions, rings, optional video and voice |

The flow itself is played by the same engine in all three. A flow that passes under `run` plays the same steps under `test`.

## One flow, start to end

This is a flow's whole life, whichever command started it. The white boxes are the ones you wrote.

```mermaid
flowchart TD
  classDef yours fill:#ffffff,stroke:#007aff,stroke-width:2px,color:#1c1c1e
  subgraph before["1. Before the browser"]
    direction LR
    A["Skip checks"] --> B["Wait for what its label follows"] --> M["Fill mem"] --> K["Every required key there?"]
  end
  subgraph setup["2. Setup"]
    direction LR
    BR["Open the page, set the device"] --> G["given: preconditions"] --> S["as: restore the session or sign in"]
  end
  subgraph steps["3. The steps"]
    direction LR
    L1["Step 1"] --> L2["Step 2"] --> L3["... each is one step, below"]
  end
  subgraph after["4. After, pass or fail"]
    direction LR
    F[".finally steps"] --> UD["Each given's undo, in reverse"] --> D["Close: video, trace, run log"]
  end
  before --> setup --> steps --> after
  class G,S,L1,L2,L3,F,UD yours
```

1. **Skip checks.** Left out of the full run? Starts on a page it doesn't open? Played by another environment? Then it is skipped here. A flow whose [label](/guides/regression#labels) `after`s others waits for them to end, and isn't played if one didn't pass.
2. **Fill mem.** `--data` wins; the [account](/guides/accounts)'s `mem` and the [mem stubs](/guides/data#stubs) fill the rest. A step that requires a key nobody supplied stops the flow here, naming it, before any browser opens.
3. **Setup.** `given` [preconditions](/guides/preconditions) play, then an `as:` account signs in (its saved session is restored, or its `signIn` flow plays). The flow's timezone and network apply with its first step.
4. **After.** `.finally` steps and every precondition's `undo` play whether the steps passed or failed. The first cleanup step puts the timezone and network back.

Three things to notice:

- **Nothing in a flow's own file runs the browser.** The file only builds the chain when it is imported. The steps run later, when the engine reaches them.
- **A failure jumps to the cleanup.** A step that fails stops the steps after it, takes a screenshot of the page, and then `.finally` and every precondition's `undo` still play, so a failed run leaves the app as it found it.
- **Cleanup never decides the result.** A failing cleanup is reported, but the flow's pass or fail is the steps'.

## One step

Every step, whatever kind of [Block](/guides/pages#the-pieces-under-a-page), goes through the same phases. The check you write decides where it can fail.

```mermaid
flowchart LR
  P["precondition"] --> A["act"]
  A --> O["observe and resolve"]
  O --> S["states"]
  S --> V["verify"]
  V --> X["expect"]
  X --> RD["read"]
  RD --> SH["screenshot"]
  SH --> N["next step"]
  P -. fails .-> FAIL["step:error, failure screenshot, skip to cleanup"]
  A -. fails .-> FAIL
  V -. fails .-> FAIL
  X -. fails .-> FAIL
```

- `verify` is retried until the page settles, then it fails with what it wanted and what the page showed.
- `expect` only reads, and every expectation of the step reports together.
- `read` is what the page shows now; it goes into the run log after every step.

## When your code runs

| What you wrote | Runs |
|---|---|
| the top of a `.block.ts` or `.flow.ts` file | once, when the file is imported: it builds values, it plays nothing |
| `do`, `expects`, `read`, `links` of a page | when a step uses them, so pages and Methods can import each other |
| `engine.map(…)…` | builds the flow once; each step plays later |
| `keys("ns")<…>({ field: () => … })` (a [mem](/guides/data) stub) | before the first step, for the keys nothing else supplied |
| `defineGivenBlock({ run, undo })` | `run` before the first step, `undo` at the very end |
| `account(…, { signIn })` | the first time a flow needs it, then the saved session is restored until its `ttl` runs out |
| a Method's `act` | in the step, once |
| `verify` [Traits](/guides/checks#built-in-traits) | after `act`, retried |
| `expect: […]` | after `verify`, once, read-only |
| `stubBefore` / `stub` / `stubOnError` | in `demo` only, around the step |
| `.finally(…)` | after the last step, pass or fail |
| labels' `after` | before the flow starts: it waits for the flows it follows |

## Where Playwright is

Under `waygraph test`, the browser is Playwright's. Each flow is one Playwright test: it gets Playwright's `page` and `context`, runs in a worker, is retried by Playwright's `retries`, and its trace and video are Playwright's. Waygraph builds the Playwright config from `config/waygraph.config.ts` (its `playwright: { … }` block is merged over the defaults), so a project has no `playwright.config.ts` of its own.

Under `run` and `demo`, waygraph launches the browser itself with the same settings, so a flow behaves the same, and adds the run log and, for `demo`, the overlay.

A spec file of your own (a plain Playwright test) can call a flow with `flow.run(context, mem)`; it runs the same life as above inside that test.
