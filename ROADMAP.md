# Waygraph roadmap

What's next. What shipped is in `git log` (one commit per change) and the [deprecated and removed forms](https://deviate-dv8.github.io/waygraph/deprecated) (every
removed form and its replacement). Not 1.0 yet: a minor version can change syntax.

## 1.0.0

**Waygraph Pilot demoable on one real consumer project**: an agent driving a live session against a real app, using that
app's own Block library. Everything it needs has shipped and is proven on `examples/saucedemo`; what's left is running it
against a real consumer.

## Next

- **Flow meta, calls as data** - a flow has `title`/`description`/`labels` (done). Calls as data (run log `step:call`, demo card and modal, Studio run step, `check --network`) and the hybrid saucedemo flow are in. Studio's page panel has a Network section, `network` config names and judges calls, and Studio's API page is the offline console (send a recorded call again, copy it as cURL or an API Block).
- **Regression on labels** - a label with `regression: false` leaves its flows out of the full run (skipped, marked in `list`, the manifest and Studio); `--label`, `--all`, `--include` and `--exclude` choose; `waygraph test` plays flows by default (`--specs` for spec files). The old `regression` config key and named sets are removed (Deprecated and removed).
- **Preconditions** - `map({ given })` with `defineGivenBlock` (run, undo, ready, sets) is in, with the Block phase order documented. Named groups (`engine.given(name, [...])`) are in, shown by name in Studio.
- **Label hierarchy and waits** - a `/` puts a label under another (`checkout/guest`; picking `checkout` takes both), and `{ name, after }` makes a label's flows start once the flows it names have ended and passed (a failed one blocks them, listed as skipped); typed from the config, in `info`, `check` and Studio's overview. `waygraph test --plan` prints the lanes before a run, and Studio's Runs → Sequence draws them, planned and as they happened (each run records its `waygraph test` and worker).
- **Studio: fast-forward frames, failure screenshots** - a fast-forward is a dashed, foldable frame around its steps (flow and run); a failing step keeps a picture of its page with the run and Studio shows it, and a run that failed before any step shows its error. A named part (`steps("Sign in as the shopper", …)`) is drawn as one folded block, the run log says which steps belong to it.
- **One-offs without a flow** - `waygraph run|demo --steps "Page, Page.do.move(arg)" [--as account]` plays a page's steps with no file, `--save name` keeps them under `.waygraph/` (`--steps @name`, `waygraph scratch promote`), `waygraph context` lists pages, moves, accounts and flows for an agent, and `waygraph check` names flows that play the same steps.
- **Panes at the same time** - `.together((m) => m.in(A)…, (m) => m.in(B)…)` plays steps of different panes in parallel (a race); every branch plays to its end and the step names each that failed; typed per pane; Studio frames it. Next: the demo narrating each branch's steps on the stage.
- **`waygraph info`** - prints what waygraph detects in a project (version, config file, base URL and where it came from, .env files, counts, labels, regression sets); `--verbose` and `--json`.
- **Typed selectors** - `sel.css` / `role` / `testId` / `text` / `label` / `placeholder` / `altText` / `title` / `within` build the strings Playwright's `getBy…` make, typed from its types; plain strings stay fine in a `_sel.ts`, and the manifest and Pilot's coverage read a `sel.*` entry with fixed arguments as its string.
- **No generated page names** - `waygraph types` and `src/waygraph-pages.d.ts` are gone; page names in `to`, `covers` and `from` are plain strings checked by `waygraph check` / `typecheck` (with a did-you-mean). Whether `to: () => Page` could bring editor completion back without a file (mutually-linking pages may give circular types) is untried.
- **A session the app ended early** - `account({ stillIn: [Trait…] })`: Traits that hold on the start page while signed in, checked after a session is restored; a failure signs in again. A session that ends in the middle of a flow (after its first step) isn't retried.
- **Refused steps** - `.refused(page, landing, [Trait…])` for flows, and `refused: [Trait…]` on a page given to some accounts (`for`), which the generated access tests assert instead of assuming. Next: Studio shows a page's refusal and the refused edge on the map.
- **Calls card** - the outcome card keeps to a third of the screen with scrolling sections, filters its calls (text, failed), and a flow can hide or show it with `map({ overlay: { calls } })`.
- **Run, demo and record by label** - `waygraph run|demo --label a,b` is in (one run, one video per flow). Next: running them in parallel across environment clones (`nodes`).
- **Studio parity** - Studio shows preconditions and their undo, refused steps and a page's refusal, the regression sets and left-out flows, labels with descriptions, accounts' session life and `stillIn`, a project overview, and `sel.*` selectors in words; the run log's `node` is read once `nodes` exists.
- **Studio batch** - the Flows page has a checklist: check flows (or the ones a label or search shows) and Run or Demo them one after another, each its own run and video, with a progress checklist on every page and Stop.
- **Parallel over environments** - `baseUrl` may be a list (clones of the app): `waygraph test` and `run --label` spread the flows over them, one flow per environment at a time; a flow pins itself with `map({ baseUrl })` (typed from the list; `exclusive` reserves it). Free environments claim the next flow as they finish (the longest first), so none waits on a slow one. Next: more than one flow at once on an environment.
- **Pilot, next** - the coverage view in Waygraph Studio's live session.
- **Session refactor** - `mem.trail` (what each step saw, typed by the page's read keys) is in. Replacing `(page, mem)` with one Session object in every hook, and Block kinds as classes, waits for 1.0.0: it breaks every Block for a model `mem` already gives.
- **Page object, the rest** - a page is one object (`url`/`from`, `read`, `do`, `expects`), a layout has `interrupts`, a
  Method is written flat; four codemods (`page-object`, `nav`, `instructions`, `mem-stubs`) move a project. A page is its own Checkpoint with inline Methods, `route: "folder"`, `frame`
  and `ctx.page.api` are in too. Still to do: Expect Blocks as plain `expects` entries (one check concept), each check's
  last result in Studio's page panel, and a Studio page view built around the object. Then the planned `qa-network-and-api-view`, `api-requests-and-races` and `block-capabilities` changes.
- **Waygraph Studio** - `waygraph studio` (the app in `ui/`); tests run in its Playwright page. Next: live sessions (`auto`, `browser`, `pilot`) through the
  session protocol, editing `config/waygraph.config.ts` from it (it shows it today), more settings (kept in the browser today). Each expectation's result in the run log (today only the one that
  failed is logged) would let it show every expectation a step met. Live updates: a project host that watches the files and the run logs and pushes changes to the
  open pages (the `ui-project-model-and-run-traces` change), instead of reading them on each request.
- **Event Blocks** - Blocks that move the world instead of the page (a webhook, a clock, a second user), through
  `ctx.world.*`, next to `ctx.ui.*` (stubs) and `ctx.page.*` (Read Blocks).

## Open

- **`Trait.visible` waits as long as Playwright lets it** - it waits for the element with Playwright's own default, which
  is unbounded inside a test, so a page that never shows it fails only at the test's timeout. It should wait at most the
  Trait's time (5 s, or its `timeoutMs`), like the other Traits; the access tests cap their page's waits meanwhile.
- **Soft expectations** - a step already reports every expectation it didn't meet; a flow-level `soft` mode would go on
  to the next steps and fail the run at the end, so one QA case reports every expected result it checks.

- **Selectors per device** - a `_sel.ts` entry with one selector per device (`menu: { desktop: "nav .menu", mobile:
  "button[aria-label=Menu]" }`), picked by the device the flow plays on; kept as plain data so other drivers can use
  it. The manifest and Waygraph Studio list the variants; `waygraph check` warns about a device an entry has none for. A
  layout's links would use it too (a sidebar on desktop, a burger menu on a phone).
- **A virtual address bar** - the stage's panes (and a single page, in a recording) show the page's url in a slim header, since a demo's window has no browser chrome: where each pane is, at a glance. Next for the stage.
- **Split view, next** - two people acting at the same moment (a race: both click at once) instead of in the flow's
  order; panes for `waygraph auto` and Pilot (an agent acting as two people); composing each pane's full-rate video into
  one (today the stage's video follows the screencast's frame rate).
- **Layouts, next** - the access tests check a layout's links (each has a selector) and the pages an account can't
  open; a Method's button has no selector to look for, so its `for` is checked by `waygraph check` only. A Method could
  name its button (`shows: Sel.archive`) for the access test to look for. Layouts that change by device (a sidebar that
  becomes a burger menu) wait on selectors per device. Disabled-but-visible links (`disabledFor`) aren't covered.
- **Split `requires`** - say which keys the caller must supply (credentials, config) and which another Block produces,
  so a failed preflight can suggest the Block that would produce the missing key.
- **Demo text matchable by the page's selectors** - the overlay is an open shadow root, and Playwright's text engines
  pierce it: `getByText("POST")` can match the network panel or the step banner. A closed shadow root would fix it; the
  session `dom` command and the overlay-beacon tests would then read through `page.evaluate`. Until then, flows played
  in a demo should prefer roles, labels and ids over bare text.
- **Network tab mocking** - the network tab observes traffic; it can't serve a made-up response. Needs a design over
  `page.route()` / `route.fulfill()` where a mocked response still shows in the panel.
- **Pilot ring tones** - a separate tone for a pure DOM read (`dom`) next to the one for an action.

## Later

- **Waygraph to MCP** - an MCP server over a live session, so a model can use the app as a virtual user through checked
  Blocks only (the step before **VirtualUser** below).
- **Scraping with Waygraph GUI** - reading data out of pages with Read Blocks, from the GUI.
- **More drivers** - not before Playwright is mastered; the engine's Playwright seams (`EngineConfig.browsers`, the
  Locator patch) would become one driver interface.

- **Federated pool** - several site-specific map packages (`waygraph map pack`) loaded together, namespaced per package,
  so route finding works across sites. Scoped to sites you own or cooperate with.
- **VirtualUser** - an agent in a Pilot session told to behave like a real user of the app (sign in, browse, decide
  what to do) rather than follow a script: load and organic-traffic testing on your own app.
- **`npm create waygraph`** - the modern entry point next to `npx waygraph init`. (Packing an existing project's pages
  for reuse is `waygraph map pack`.)
- **A freeform scaffold** - a second `init` template in the freeform layout, for projects that don't use `src/map/`.
- **Narrated videos** - a recorded demo speaks its captions and slides (`demo.voice`, done). Next: hearing the voice
  live in a headed demo, a `ctx.ui.say(...)` for a line that's spoken but not shown, and a `waygraph clip` command
  that renders a flow's video with its voice-over in one go.
- **Separate packages** - whether the engine, demo, sessions and traverse become separate npm packages or stay one
  package with clear internal layers (`src/ARCHITECTURE.md`) is undecided.
