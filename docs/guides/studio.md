# Waygraph Studio

Your project in the browser: its pages and the moves between them, its [flows](/guides/flows) step by step, its runs, and a button to play any flow.

![The Sauce Demo example's map: the menu layout and the site above, each page by its address, the moves between them](/studio/map.jpg)

::: tip You need this when
you want to see the map of the app, read a failed run with its screenshots, or hand a non-developer a way to run flows.
You don't need it to write or run tests: everything in it is also in the terminal.
:::

```sh
npx waygraph studio            # in the project, or any folder inside it
npx waygraph studio ../shop    # another project
```

It prints an address (`http://localhost:9294`, or the next free port; `--port N` picks one). Ctrl-C stops it, and any flow it is still
playing. Studio needs Node 24 or newer, like waygraph, and nothing else to install.

Studio reads and plays; it never changes your files. The map and flows come from [`waygraph manifest`](../reference/run-log#the-manifest),
the runs from `.waygraph/runs/`, and **Run** and **Demo** start the project's own `waygraph run` and `waygraph demo`, so a run from
Studio writes the same [run log](/reference/run-log) as one from a terminal.

## The map

The project as a site map: each site at the top (your base URL's host, and any other site a page names), its pages below by address.

- **Arrows** are the moves between pages, labelled with the [Blocks](/guides/pages#the-pieces-under-a-page) that make them (Nav blue, Method grey, API green).
- **A page's box** shows its newest screenshot, its address, how many flows pass through it and how many failed, and what it shows.
- **A layout** is a dashed halo behind the pages it covers, with its links as chips.
- **A live session** (`waygraph pilot start`, `waygraph auto`): the page the browser is on says **you are here** and follows it.

Find a page, flow or Block with the button at the top, `/`, or Ctrl/Cmd-K. The bottom bar holds the legend, the switch between
left-to-right and top-down, and, when the project has [accounts](./accounts), **As planner**: the map as one [account](/guides/accounts) sees it,
with the pages it can't open and the Blocks it isn't given left out.

![The legend: shapes, lines, the Blocks on a line, and what's in a page's box](/studio/map-legend.jpg)

Click a page for everything about it: its screenshot, what it shows, how to arrive, what you can do there, what is expected, the
selectors its Blocks read, the calls its newest runs made (with the findings `waygraph check --network` would give), and the flows
that touch it, failing first. A page a negative flow is refused from shows **refused:** with the [Traits](/guides/checks#built-in-traits) that say how the app turns
the account away.

![InventoryPage's panel: what it shows, what you can do there, the ways in, and more](/studio/map-page.jpg)

Click a line for the move: the Blocks that make it, and what each does to a [state](./data#states). A project that declares states
gets a switch per state: a page that needs one is locked and dimmed while it is off.

The map follows your system's light or dark theme.

## Flows

Every flow by its folder, failing first, with its steps, expectations and newest run. Filter by failing, passing or not run, or search
by a step.

![The flows of Sauce Demo, by folder](/studio/flows.jpg)

Open one for its steps on a canvas, each with what it expects, and its recent runs. A flow with [panes](./split-view) shows one lane
per [pane](/guides/split-view#panes). Its side panel has **Meta** (title, [labels](/guides/regression#labels), ticket, owner, video key, settings, the preconditions it is given, and why
a label's `regression: false` ([Regression](./regression)) leaves it out) and **Code**. A flow that needs values has a **Data it is played with** form above
the Run button; it is sent in the environment, so a password never shows in the run's command.

![checkoutFlow: nine steps, and its newest run](/studio/flow.jpg)

A [precondition](./preconditions) and a refused step each have their own icon and colour, on the canvas and in a run. A fast-forward is drawn as a dashed frame around the steps it holds, on the flow and in a run; click its header to fold it. A part with a name (`steps("Sign in as the shopper", …)`) is one folded block: click it to open its steps, so a flow that signs in the same eight steps every time shows one.

### Playing a flow

- **Run** plays it in the background (`waygraph run`); **Demo** opens a browser with the step panel (`waygraph demo`); **Playwright UI**
  opens it in Playwright's UI mode.
- **Verify only** skips the expectations (`--no-expect`). **Record video** and **Show the browser** say how it plays.
- The run's page follows it step by step, and every page shows what is playing, with **Stop**.

### Run a batch

Each flow has a checkbox. **Check the N shown** checks what the filters show (pick a label first to check just those). A bar at the
bottom has the same switches as a single play and **Run N** / **Demo N**. The flows play one after another, each as its own run
and, when recording, its own video at its `map({ video })` key. A failing flow doesn't stop the rest, and flows that need data are
filled from [mem stubs](./data#mem-stubs-fake-values). A checklist on every page follows them (waiting, playing, passed, failed),
with **Stop**. It is `waygraph run --label` from the terminal, over the flows you picked.

## Runs

Every run from the [run log](../reference/run-log), newest first, step by step: whether it passed, how long it took, where it ended,
its screenshot, and what the flow expected after it. A run against one environment of a [list](./regression#parallel-over-environments)
shows it in its own column. A run of one flow shows **Flow code** in a draggable panel, the lines already played tinted green or red.

![A passing checkout, step by step: each step's time, address and the pages it went between](/studio/run.jpg)

A failed step opens with a picture of the page as the step left it (kept with the run), what its check wanted, what it saw, and the [mem](/guides/data) the run was given. A run that failed before any step shows its error on the canvas and on its card:

![A run that failed on purpose: the menu isn't on the login page, and the check says so before clicking](/studio/run-failed.jpg)

- **Run again** or **Demo again** replays with the mem the run was seeded with (`--replay`).
- A run recorded with `--video` has **Video** and **Download video**. A run with a Playwright trace has **Trace**
  (open it with `npx playwright show-trace`).

## Sequence

How `waygraph test` plays in parallel: **Runs → Sequence**. A lane is an environment (or a worker of the only one), a bar is a flow, and a gap before a bar is a wait. Pick a test that ran, or **Plan**, which is what the next run would do, drawn before anything plays from each flow's last time (`waygraph test --plan` prints it). The plan also lists the flows the run won't play: left out by a label, or missing data. A test that is still playing draws itself as it goes.

![Two workers playing a test: the lanes in time, each bar a flow](/studio/sequence.jpg)

![The plan before a run: the same lanes, sized from each flow's last run](/studio/sequence-plan.jpg)

## Blocks

Every Block by folder, with its kind, route, what it requires and how its newest runs went. Open one for what it checks, the
selectors it reads, its code, the flows that use it, how often it ran and failed, and whether it navigates or only changes the
address (a tab or a filter in the query). The tabs beside it list a page's `read` fields, its selectors and the mem keys.

![Sauce Demo's Blocks by folder, with their routes and runs](/studio/blocks.jpg)

## API

Off in the sidebar until Settings turns it on; it still opens at `/api`. The calls the newest runs made, listed by route. Pick one
and its method, address, headers and body fill a form (credentials were masked in the run log, so add them back), **Send** it from
Studio's server, and read the answer. **Copy as cURL** and **Copy as API Block** take it out: the second is a `defineApiBlock` to
paste into a Block file. See [API calls](./api).

## Project

The project's waygraph commands as buttons, run with its own waygraph, one at a time, with their output. Commands that change files
ask first. Above them, an **overview** says what `waygraph info` does: the base URL and where it came from, the counts, every
**label** and how many flows carry it, what the full run **leaves out** (the labels with `regression: false`) and why, and each **account** with its
`ttl` and `stillIn` Traits. Below, the [config](../reference/config) as it resolves.

![The Project page: commands by group, and the config](/studio/project.jpg)

## Playwright and settings

**Playwright** opens Playwright's UI mode over your flows (`waygraph test --flows --ui`) inside Studio; each flow is a test you can
run, watch and step through. **Settings** (the gear in the sidebar, kept in your browser) picks which pages the sidebar shows and
whether a demo started here advances by itself (`--auto-next`).

The screenshots on this page are made with `npm run docs:studio-shots` in the waygraph repo, from the [Sauce Demo example](../saucedemo/).
