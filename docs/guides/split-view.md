# Split view

::: tip You need this when
a scenario has two sides at once: a planner requests and an admin approves, one person sends and another receives. You don't need it for a [flow](/guides/flows) with one person.
:::

Some scenarios have two sides: a planner requests a repair and an admin approves it, one person sends a message and
another receives it, someone signs up while the mail catcher receives the link. A flow with **panes** plays them as one
story, in order, with both screens side by side.

```ts
// src/panes.ts: a pane is a value, like an account or a page
export const PlannerPane = pane("planner", { as: Planner });
export const AdminPane = pane("admin", { as: Admin });

export const approvalFlow = engine
  .map({ panes: [PlannerPane, AdminPane] })
  .in(PlannerPane)
  .gotoPage(Registry)
  .method(Registry.do.requestRepair)
  .in(AdminPane)
  .gotoPage(Requests)
  .method(Requests.do.approve)
  .in(PlannerPane)
  .gotoPage(Registry, { expect: [Machine.status.is("Approved")] });
```

> The planner requests a repair. The admin approves it. Back with the planner, the machine reads Approved.

## How it differs from a base run

A base run has one browser page: every step acts on it, one after another. A flow with panes has one page per person, each its own browser context (its own cookies, its own signed-in account). The steps are still written, and played, in one order; `.in(pane)` says which page a step acts on.

```mermaid
flowchart LR
  subgraph base["A base run: one page"]
    direction LR
    b1["open Registry"] --> b2["request repair"] --> b3["open Requests"] --> b4["approve"] --> b5["read the status"]
  end
```

```mermaid
flowchart LR
  subgraph planner["planner pane: its own page, signed in as Planner"]
    direction LR
    p1["open Registry"] --> p2["request repair"]
    p3["read the status: Approved"]
  end
  subgraph admin["admin pane: its own page, signed in as Admin"]
    direction LR
    a1["open Requests"] --> a2["approve"]
  end
  p2 -- "1st, then" --> a1
  a2 -- "2nd, then" --> p3
```

Both panes see the same app, so what one does shows up on the other (the request the planner made is the one the admin approves). Mem is shared, but each person keeps their own states and their own cookies.

## Panes

`map({ panes: [...] })` names the flow's panes, each declared once with `pane(name, options)` and used as a value: `.in(PlannerPane)`, `.close(AdminPane)`, `with: AppPane`: found and renamed everywhere at once, shared between flows. Each is a page in its own browser context: its own cookies, its own signed-in
person, its own device.

| A pane's option | Means |
|---|---|
| `as: Planner` | signed in as that [account](/guides/accounts) before its first step (the kept session, as `map({ as })` does) |
| `device: "mobile"` | it plays on that device: its size, its phone [layout](/guides/layouts), touch |
| `with: AppPane` | another page in the `app` pane's context: the same person, a second tab (the app and the mail catcher) |
| `baseUrl: "https://staging.example.com"` | its relative addresses are on another site |

`.in(pane)` says which pane the next steps act in, until the next `.in()`; a flow with panes names one before its first
step. Each pane keeps its own page: TypeScript checks every step against where **its** pane is, so back in the planner's
pane the next step starts where the planner left off. [Blocks](/guides/pages#the-pieces-under-a-page) don't change: a Block acts on a page, and the flow says
which.

Panes share the flow's [mem](/guides/data), so what one side makes the other reads (a request id, a message). Switching to a pane puts
its account's own data back (`account({ mem })`): each side reads its own person.

A failure names its pane: `approve (in admin, as admin): check "…" didn't pass`. The [run log](/reference/run-log) says each step's pane.

## One screen, then two, then one

A pane opens when the flow first acts in it, so a flow starts on one screen and splits when a second pane joins.
`.close(pane)` closes another pane (its browser context, and every pane sharing it) and the flow goes on in the one it's
in: back to one screen. `.in()` it again later and it opens afresh, signed in again.

```ts
engine
  .map({ memStub: true, panes: [Standard, Problem] })
  // one screen
  .in(Standard)
  .gotoPage(Inventory)
  .method(Inventory.do.addToCart)
  // two, side by side
  .in(Problem)
  .gotoPage(Inventory)
  .gotoPage(Cart)
  // one again
  .in(Standard)
  .gotoPage(Cart)
  .close(Problem)
  .gotoPage(Inventory);
```

Any pane closes, the first one too, in a run, a test or a demo alike.

## Seeing it

| | Panes |
|---|---|
| `waygraph run`, `waygraph test` | play with no stage, headless unless asked |
| `waygraph demo`, `--video` | side by side on a **stage**: one window, one video. Each pane is labelled (its name, who is signed in, its device), the one acting is outlined, and each has the demo's UI (rings, captions, its step panel, the voice-over) on its own page. Only open panes show: one fills the stage, a second splits it, more share it as a grid. What you do on the stage goes to the pane under the pointer (a click on Next, a scroll, a key), so a demo with panes is driven as one on a single page |
| `--split windows` | each pane in a real browser window, side by side across the screen, for watching live and clicking into |
| `--video-panes` | with `--video`, also one video per pane, at its full frame rate |

The stage shows each pane live from its screencast, as Playwright's own UI shows a test: smooth enough to follow, a
little stepped next to a pane's own video (`--video-panes`).

## At the same time: `.together`

Steps in different panes normally play one after another, in the order written. To test what happens when two people act at the same moment (a race, a double submit, a conflicting edit), put their steps in `.together`:

```ts
export const cancelRaceFlow = engine
  .map({ panes: [PlannerPane, AdminPane] })
  .in(PlannerPane)
  .gotoPage(Registry)
  .in(AdminPane)
  .gotoPage(Requests)
  .together(
    (m) => m.in(PlannerPane).method(Registry.do.cancel),
    (m) => m.in(AdminPane).method(Requests.do.approve),
  )
  .in(PlannerPane)
  .gotoPage(Registry, { expect: [Machine.status.is("Cancelled")] });
```

```mermaid
flowchart LR
  before["planner and admin are on their pages"] --> t
  subgraph t["together"]
    direction TB
    a["planner: cancel"]
    b["admin: approve"]
  end
  t --> after["both done: planner reads the status"]
```

- Each branch names its pane with `.in()` and plays its own steps in order (as many as you write). The branches start together; the flow goes on when **all** have ended.
- **A failing branch doesn't stop the others.** Every branch plays to its end, and the step fails naming each one that failed (`together: 1 of 2 failed`, then `in planner: …`). A race test needs to see both outcomes.
- Each branch is type-checked against where its pane is, and after `.together` each pane is where its branch ended. The step belongs to no pane, so name one again with `.in()` after it.
- Each step in the run log has its pane and its own start and end, so the overlap is visible. Studio draws the group as a frame labelled **together**.
- Every step still runs its checks (`verify`, `expect`, `read`) as in any flow. In a demo, the group is one step in the step panel: both panes act on the stage at once.

## Compare two runs

`--compare` plays one flow twice, side by side, step by step together, and says where the two sides differ:

```sh
npx waygraph demo checkoutFlow --compare device=desktop,mobile
npx waygraph run adminFlow --compare as=planner,admin
npx waygraph run checkoutFlow --compare config=staging,default
```

| `--compare` | Each side |
|---|---|
| `as=a,b` | signs in as that account (the flow's own sign-in step goes) |
| `device=a,b` | plays on that device |
| `config=a,b` | plays on that config's `baseUrl` (`config/waygraph.<name>.config.ts`; `default` is `waygraph.config.ts`) |

A flow with panes compares the same way: each of its panes plays once per side (`planner (desktop)`, `planner
(mobile)`), each side's with that side's device or config; compared by account, the pane the flow starts in (its main
person) is the one signed in as each side's account. `.close(pane)` closes that pane on each side.

After each step it compares where each side landed, whether it passed, and each field its page reads (signing in isn't
compared). The differences go in the run log (`compare:diff`) and print at the end:

```
waygraph compare (as planner | admin): 1 step differs
  step 2 open-admin: outcome: locator.click: Timeout 2000ms exceeded. | passed
```

A side that fails stops; the other plays on to the end. Only failures fail the run; differences alone don't.

## In Waygraph Studio

A flow with panes, and its runs, show as lanes: one per pane, each step at its place in the flow, so the arrows read in
order across them. A compared run marks each step where the two sides differed. See [Waygraph Studio](./studio).
