---
name: waygraph-convention
description: Author or review waygraph pages, Blocks and flows under the Waygraph Map convention - use when writing new pages, flows or accounts, rearranging folders, or answering "how should this project be organized", not when driving an already-built session (use waygraph-pilot / waygraph-blind-pilot for that).
---

This is how things are shaped and placed. Write or rearrange files so `waygraph check` and `waygraph map` stay clean. The
site (https://deviate-dv8.github.io/waygraph/) has one page per topic; each rule below names the page that teaches it. To
operate an existing project use `--skill-pilot`; to start cold on a live site use `--skill-pilot-blind`. The worked example is
`node_modules/waygraph/examples/saucedemo`: copy its shapes, not its names.

## What it is for

Waygraph is an opinionated Playwright, testing first. When two ways of writing something both work, pick the one that makes the
flow read more like the scenario and the Block more reusable. Demos, sessions and agents reuse the same pages; they never justify
a Block or flow that is harder to read as a test.

## Work through waygraph, never around it

Everything you add is waygraph: pages and Blocks in `src/map/`, flows in `src/flows/`, accounts in `src/accounts/`, mem keys with
stubs in `src/states/`, the config. No script of your own that drives a browser, no helper that pokes the page outside a Block,
no runner of your own, no check with its own retries. A workaround is invisible to `waygraph check`, the map, the demo and the
next agent. A person may do a one-off by hand; that is not a pattern to copy.

| Instead of | Use |
|---|---|
| a sign-in script, a saved-session Block, tokens in env | `account(name, { signIn, mem, ttl, stillIn })`; flows `map({ as })` ([Accounts](https://deviate-dv8.github.io/waygraph/guides/accounts)) |
| a runner of your own, a list of flows | `waygraph test` (`--workers`, `--retries`, `-g`, `--label`), `map({ input })` for cases |
| a check written over `page` | the page's `read`: `Page.read.x.is(…)`, `Page.check(why, ({ x }, mem) => …)`, or an Expect Block |
| a retry, polling or `waitForTimeout` | nothing (verify retries); `{ settle: true }` on a step whose page keeps changing |
| a helper that drives the page outside a Block | a Method, one file in the page's `_methods/` |
| a step that dismisses a banner or modal | `interrupts` on the page that covers it |
| an iframe selector prefix | `frame: "#embed"` on the Page Block |
| `fetch` in a test or helper | an API Block (`defineApiBlock`) in `(main)/(api)/` ([API calls](https://deviate-dv8.github.io/waygraph/guides/api)) |
| seed data from a script | a Given Block in `(main)/(given)/`, `map({ given })` ([Preconditions](https://deviate-dv8.github.io/waygraph/guides/preconditions)) |
| your own email polling | the Mailpit / MailHog Blocks and `claimOnce` |
| `page.route` / CDP in a Block | `map({ network, timezone })` |
| hand-written banners or highlights | `ctx.ui` only; never touch `#wg-*` or `window.__wg*` |
| a role check inside a flow | `for: [accounts]` on the link, Method or Page Block; `.refused(...)` for a negative case |
| hand-written evidence (logs, copied screenshots) | the run log, `screenshot: true`, `--video`, Studio |

When waygraph can't do what the task needs, stop and say so: what you needed, what is missing, and the smallest thing that would
let a Block or flow do it. A gap reported is fixed once; a gap worked around is copied into every project.

## One-offs are not flows

Don't write a `.flow.ts` to look at something, reproduce a bug or check one thing: that bloats the repo with flows nobody reruns.

1. `waygraph context`: the pages with their moves, the accounts, and the flows that already exist. Reuse or extend a flow before writing another.
2. A one-off is `waygraph run --steps "Page, Page.do.move, Page.do.other(\"arg\")" [--as <account>] [--mem-stub]` (`demo` to watch). `--save <name>` keeps it in `.waygraph/`, not the repo.
3. A flow is a scenario someone will rerun: `waygraph scratch promote <name> --title … --description … --label …` (or `waygraph gen flow`), in `src/flows/<page>/`. `waygraph check` names two flows that play the same steps; keep one.

## Rules

1. **One distinct action per Block.** Fill and submit are two Methods (`fill-username`, `fill-password`, `submit-login`), never
   one that "fills and logs in" (`waygraph check`: `multi-input`, `combined-action`).
2. **A Method is something a user can do on the page, not a step of one test.** A page's `do` is its menu; `waygraph auto` and
   Pilot list it. Write the general Method (`fill-email`), pass the scenario's value as a param (`Login.do.fillEmail("a@b.c")`)
   or in mem, and put the scenario's check in the step's `expect`. A Method only one flow uses is a smell.
3. **Start from `waygraph gen`** (`gen page`, `gen method`, `gen flow`, `gen keys`, `gen account`) and fill in the TODOs; it
   never overwrites. A Method is one file in `_methods/`, a function of its page (`(self: PageHandle<"Login">) => self.method({…})`).
4. **Navigation only in a page's address or a Nav.** `url` / `click` / `route` on the Page Block, `defineNavBlock` for a move that
   isn't a page's own address. A Method's `act` never navigates. A page that exists only after something else declares `from`.
5. **Selectors live in the page's `_sel.ts`**, never inline: plain strings (CSS first: an id, a class, `[data-testid]`) or typed `sel.*`
   builders (`sel.role("button", { name })`, `sel.testId`, `sel.label`, `sel.within`). No regex or XPath where a class or id
   targets it. Mem keys store values, not selectors ([Pages](https://deviate-dv8.github.io/waygraph/guides/pages)).
6. **Two questions, two homes.** `verify` answers "did this step do what it says?" (it arrived, its action took effect), true in every
   flow. What a scenario expects is `expect: [...]` on the step (or on the Block when every use expects it): Expect Blocks, Traits,
   `Page.read.x.is(…)`. Expectations only read; an action a check needs is a step before it. A Trait returns `{ ok, saw }`;
   never wrap a check in your own retry. A transition never ships with an empty `verify` ([Checks](https://deviate-dv8.github.io/waygraph/guides/checks)).
7. **A page is its own Checkpoint** with its own address: `definePageBlock({ name, checkpoint: "Home", url, read, do, expects })`.
   What changed on it is a field of its `read`, not another Checkpoint. Page names in `to`, `covers` and `from` are plain strings.
   `Start` is where every flow begins.
8. **Every page has a `read`**: what it shows, as typed data, read after every step. Never a mem stub; mem is what a flow is given.
9. **Data is mem keys**: `keys("shop")<{ credentials: Creds }>({ credentials: () => … })` in `src/states/<ns>.mem-keys.ts`, used as
   `ShopKeys.credentials`. `requires` lists only keys supplied from outside the flow. Data a run creates is made from `unique`,
   never a constant or `Date.now()`, and deleted in `.finally(...)` ([Data](https://deviate-dv8.github.io/waygraph/guides/data)).
10. **Reading a value into mem happens in `act`** (`mem.set`). `observe` is only for a Block that branches.
11. **UI on many pages is a page that covers them**: `definePageBlock({ covers: "children", links, read, interrupts })` on the folder's
    page ([Layouts and access](https://deviate-dv8.github.io/waygraph/guides/layouts)). Never the same Nav on every page.
12. **What the app is (signed in, a role) is a `state()` mem key**; pages `needs` it, Methods and links `sets` it.

## Flows

- Build with `engine.map({ … }).gotoPage(Page).method(Page.do.x, { expect: [...] })`. Settings go in `map({ … })`; the chain is the flow,
  with no closing call ([Flows](https://deviate-dv8.github.io/waygraph/guides/flows)). Import pages, not Blocks, with the project's `#config/`,
  `#map/`, `#states/` names; no file is imported for its side effect.
- **One flow per scenario**, in `src/flows/<page>/<outcome>.flow.ts`, exported as `<page><Outcome>Flow`, with `title`, `description`
  and `labels`. A flow over many data cases declares `map({ input })`; exports that differ only by data are a smell.
- Several Methods of one page: `.on(Page, (p) => p.fill("x").submit())`. Steps reused across flows: `steps(Page, (m) => …)`, or `steps("Sign in as the shopper", Page, (m) => …)` when they should read as one block in Studio, played with
  `.steps(part)`. A flow about one outcome says `{ lands: X }`, never a cast; to follow every outcome use `.branch()`.
- **A flow that starts signed in runs `as` an account.** Give it a `ttl` a little under the app's session length, and
  `stillIn: [Trait…]` when the app can end a session early.
- **Labels are typed in the config** (`labels: ["smoke", { name: "auth", flows: [...] }]`); a `/` puts one under another (`checkout/guest`), and `{ name, after: "setup" }` makes its flows wait for another label's, never an ordering written into flows or a script; `{ name: "empty-db", regression: false }` leaves a label's flows out of
  the full run; `baseUrl` may be a list of environments, a flow pins one with `map({ baseUrl })`
  ([Regression](https://deviate-dv8.github.io/waygraph/guides/regression)).
- **A negative case is `.refused(Page, LandsOn, [Trait…])`**, never `expectedFailure` and never a try/catch around `gotoPage`.
- **Demo narration is a stub chained where the flow uses the Block** (`AddItemBlock.stub((ctx) => ctx.ui.ring(…))`), never in the Block's
  definition. Captions are spoken: write them as a person would say them, and give each Expect Block a `description`. Pace is
  `{ pace }` on a step, `demoPace` on a flow, `demo` in the config ([Demo](https://deviate-dv8.github.io/waygraph/guides/demo)).
- **Shared things are claimed**: `claimOnce(name)`, never a lock file of your own.
- **Environment values come from `.env`** (`defineConfig(({ env }) => ({ baseUrl: env.BASE_URL }))`, `--env staging`); another config
  is `config/waygraph.<name>.config.ts`, chosen with `--config`. Project settings live in `config/waygraph.config.ts`, and flows
  import `engine` from it; there is no `playwright.config.ts`.

## Split view: two people, or the app and a helper, in one flow

Anything that has two sides at once (a planner requests and an admin approves, one sends and one receives, signup plus the mail catcher) is **one flow with panes**, never two flows, a sign-out and sign-in in the middle, or a copy of the flow.

```ts
export const PlannerPane = pane("planner", { as: Planner });          // a value, declared once, shared by flows
export const AdminPane = pane("admin", { as: Admin });
export const approvalFlow = engine
  .map({ panes: [PlannerPane, AdminPane] })
  .in(PlannerPane).gotoPage(Registry).method(Registry.do.requestRepair)
  .in(AdminPane).gotoPage(Requests).method(Requests.do.approve)
  .in(PlannerPane).gotoPage(Registry, { expect: [Machine.status.is("Approved")] });
```

- A pane is a page in its own browser context (own cookies, signed-in person, device). Options: `as: Account`, `device: "mobile"`, `baseUrl`, `with: OtherPane` (a second tab of the same person: the app and the mail catcher).
- `.in(pane)` says where the next steps act, until the next `.in()`; each pane keeps its own page, so TypeScript checks every step against where **its** pane is. Blocks don't change: a Block acts on a page, the flow says which.
- Panes share the flow's mem (what one side makes the other reads) but each person has their own states and `account({ mem })`. `.close(pane)` goes back to one screen; `.in()` it again later and it opens afresh.
- To test two people acting at the same moment (a race), `.together((m) => m.in(A).method(…), (m) => m.in(B).method(…))`: the branches play at once, every branch finishes, and the step names each that failed; name a pane again after it.
- A failure names its pane: `approve (in admin, as admin)`; the run log says each step's pane.
- Watch it: `waygraph demo <flow>` shows the panes side by side on one stage (one window, one video, the acting pane outlined); `--split windows` puts each in a real window; `--video --video-panes` also records each pane on its own. `run` and `test` play them with no stage.
- The same flow two ways is `--compare`, never a copy: `waygraph demo <flow> --compare as=planner,admin | device=desktop,mobile | config=staging,default` plays it twice side by side, step by step, logs where the sides differ (`compare:diff`) and fails only on failures.
- Studio draws a flow with panes as lanes, one per pane.

Pointers: [Split view](https://deviate-dv8.github.io/waygraph/guides/split-view), [Accounts](https://deviate-dv8.github.io/waygraph/guides/accounts).

## Block kinds and folders

| Kind | File | Helper |
|---|---|---|
| Page | `_page.block.ts` | `definePageBlock` |
| Nav | `_nav.block.ts` | `defineNavBlock` / `defineNavClickBlock` |
| Method | `_methods/<key>.method.block.ts` | `self.method({…})` or `defineMethodBlock` |
| Expect | `_expect/*.expect.block.ts` | `defineExpectBlock` (in `expect: [...]`, never a step) |
| API | `*.api.block.ts` | `defineApiBlock({ from, to, call })` |
| Given | `(given)/*.given.block.ts` | `defineGivenBlock({ run, undo })` |

```text
src/map/
  (main)/                 # the app under test; groups never appear in a Checkpoint tag
    (app_base)/           # its pages: a folder per real URL path, verbatim
      dashboard/          # /dashboard: _page.block.ts, _sel.ts, _methods/
    (api)/                # API Blocks
    (given)/              # preconditions
    (<tenant>)/           # one group per subdomain, for a multi-tenant app
  (external)/             # another origin (mail catcher, REST client)
```

`(group)` folders and `_`-prefixed names are not URL segments. A bare folder is a real URL segment, and `waygraph map` fails when a
folder doesn't match its page's address. Browser-driven tools for another origin go in `(external)/<tool>/`, never under the app's tree.
`waygraph info` shows what waygraph detected (config, base URL, counts, labels, what the full run leaves out): run it first when something isn't picked up.

## Verify before you call it done

```bash
npx waygraph check .          # orphans, nav escapes, inline selectors, bad practices
npx waygraph typecheck .      # tsc --noEmit plus the same warnings
npx waygraph map .            # exit 1 if a folder path doesn't match its real URL
npx waygraph validate .       # every .flow.ts loads
npx waygraph graph .          # nodes, edges, skipped, orphans: counts should make sense
npx waygraph check --network latest   # a run's HTTP calls: duplicates, N+1, slow, large, failed
npx waygraph studio           # the map, flows and runs in the browser, for a person to look at
```

Every `run`, `demo` and `test` writes `.waygraph/runs/<runId>.jsonl`: read the newest to see which Block failed and why before
re-running. Static tools only find gaps in Blocks that exist; a live `auto` / `browser` / `pilot` session warns once per element on
a link or button no Block covers (`auto console <sessionId>`; see `--skill-pilot`).

## Related

```bash
npx waygraph --skill                 # list
npx waygraph --skill-pilot           # drive an existing project
npx waygraph --skill-pilot-blind     # cold start: raw operations, author Blocks as you go
npx waygraph --skill-convention      # this file
```

Agent personas (author, planner, healer): `npx waygraph agent-dive --loop claude`. Docs: https://deviate-dv8.github.io/waygraph/guides/pages
