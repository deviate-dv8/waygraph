# CLI

`waygraph <command> [project]`: the project defaults to the current folder. `waygraph --help` lists the commands by group, `waygraph <command> --help` says what one does and lists its flags (from the same table the CLI parses, so an unknown flag stops with the reason), and a mistyped command suggests the closest (`waygraph rnu`: did you mean run?). `waygraph --version` prints the version.

## Which command?

| You want to | Use |
|---|---|
| play one flow, fast | `waygraph run` |
| play every flow as the regression suite | `waygraph test` |
| watch a flow, or record it for a person | `waygraph demo` (`run --video` records without the overlay) |
| see the map and runs in a browser | `waygraph studio` |
| let an agent explore and drive the app | `waygraph auto`, `waygraph pilot` |
| see what the project resolved to | `waygraph info` |
| catch mistakes before running | `waygraph check`, `waygraph map` |
| try waygraph without a project | `waygraph try demo` |

## Play flows

| Want | Command |
|---|---|
| list flows (file → export) | `waygraph list` |
| run a flow | `waygraph run checkoutFlow` · `waygraph run src/flows/checkout.flow.ts` |
| a one-off, no flow file | `waygraph run --steps "Page, Page.do.move(arg)" [--as account] [--save name]` · `--steps @name` · `waygraph scratch list|promote` |
| the project in one page (pages, moves, accounts, flows) | `waygraph context` |
| run two in a row | `waygraph run "loginFlow then shopFlow"` |
| run Blocks by name | `waygraph run "loginFlow then nav-cart"` |
| watch it step by step | `waygraph demo checkoutFlow` ([flags](../guides/demo#flags)) |
| show the browser, record it | `waygraph run checkoutFlow --non-headless --video` |
| every `.branch()` path | `waygraph run checkoutFlow --all-branches` |
| the same flow two ways, side by side | `waygraph run checkoutFlow --compare device=desktop,mobile` (`as=a,b`, `config=a,b`; [Split view](../guides/split-view#compare-two-runs)) |
| a flow with panes in windows, a video per pane | `waygraph demo approvalFlow --split windows` · `--video --video-panes` |
| a JSON report | `WAYGRAPH_JSON=1 waygraph run checkoutFlow` |

| Data flag | Does |
|---|---|
| `--data '{"saucedemo.credentials":{…}}'` | seeds mem by key name |
| `--input '{…}'` · `--input @cases.json` | the flow's input; an array plays it once per item |
| `--replay <runId>` | the mem a past run was seeded with (a per-run value, from `unique`, made new) |
| `--fresh-sessions` | every account signs in again: a saved session (an account with a `ttl`) isn't used, and the new one is saved (also on `waygraph test`) |
| `--mem-stub` | fill missing keys from mem stubs, opted in or not |
| `--no-expect` | run each step's `verify` only, none of the expectations (`expect: [...]`) |
| `--env <mode>` · `--config <name>` | which `.env` / config file ([Config](./config)) |

## Test

| Want | Command |
|---|---|
| every flow as a test | `waygraph test --flows [-g text] [--workers N] [--retries N]` |
| the project's specs | `waygraph test [...playwright args]` |
| Playwright's UI mode | `waygraph test ui` |
| the HTML report · a trace | `waygraph test report` · `waygraph test show-trace <trace.zip>` |
| crawl every edge | `waygraph traverse --parallel N --min-edge-coverage 80%` |

More: [Running flows](../guides/running), [Regression and parallel runs](../guides/regression).

## Explore and drive

| Want | Command |
|---|---|
| pick Blocks by hand | `waygraph auto` (browser panel) · `waygraph auto --cli` (terminal) |
| find a route and play it | `waygraph auto --blocks LoginPage OrderComplete` |
| start a session for an agent | `waygraph pilot start` · `waygraph browser start [--headless] [--goto <url>]` |
| list · stop sessions | `waygraph browser sessions [--json]` · `waygraph browser stop <id>` / `--all` |
| the menu · run one pick | `waygraph pilot status <id>` · `waygraph pilot send <id> "<index or Block name>"` |
| go to a Checkpoint | `waygraph pilot reach <id> <Checkpoint>` |
| what the page shows | `waygraph pilot read <id> [path] [--where field=value] [--rows 20:40]` |
| the DOM | `waygraph pilot dom <id> [--mode full] [--selector s] [--depth n]` |
| history · errors · storage | `waygraph pilot trace <id>` · `console <id>` · `storage <id>` |
| stream it live | `waygraph pilot watch <id>` |
| re-detect where it is | `waygraph pilot resync <id>` |
| paint rings | `waygraph pilot highlight <id> "#x\|Label\|tone; .y\|Label2"` (or JSON) |
| act with no Block | `waygraph auto click <id> <sel>` · `type <id> <sel> <text>` · `goto <id> <url>` |
| load new Block files | `waygraph auto reload <id>` |
| reattach a terminal | `waygraph browser attach <id>` |

`auto`, `browser` and `pilot` reach the same session by the same id. More: [Agents](../guides/agents),
[Pilot](./pilot).

## Inspect the project

| Want | Command |
|---|---|
| lint Blocks | `waygraph check` (warnings only) |
| what a run's HTTP calls say about its pages | `waygraph check --network <runId\|latest>`: the same GET twice, one route with many ids (N+1), slow (> 1 s), large (> 100 KB), uncached, failed calls, too many at once |
| `tsc --noEmit`, then the lint | `waygraph typecheck [--no-practices]` |
| folders match URLs | `waygraph map` (exits 1 on a mismatch) |
| pack a map group | `waygraph map pack <group> [--out dir] [--name pkg] [--version x.y.z]` |
| the graph | `waygraph graph [--mermaid]` |
| generate a page, Method, flow, keys, account | `waygraph gen <page|method|flow|keys|account> <name> [--read a,b] [--do a,b] [--shell] [--inline] [--dry]` ([Generate](../guides/project#generate)) |
| a typo in a page name (`to`, `covers`, `from`) | `waygraph check` / `waygraph typecheck` name the page that doesn't exist and the one you probably meant |
| everything as JSON | `waygraph manifest [--out file]` ([Run log and manifest](./run-log)) |
| the project in the browser: map, flows, runs, play a flow | `waygraph studio [project] [--port N]` ([Waygraph Studio](../guides/studio)) |

## Set up and update

| Want | Command |
|---|---|
| a new project | `waygraph init my-app` |
| try Sauce Demo in a temp folder | `waygraph try demo` · `try auto` · `try auto:cli` |
| update scaffold files | `waygraph upgrade [paths] [--apply] [--overwrite] [--diff]` |
| refresh agent skills | `waygraph upgrade --skills` |
| rewrite removed code | `waygraph upgrade --codemod keys` (also `flows`, `checkpoints`, `lands`, `ff`, `chain`, `pages`, `expect`) |
| see what waygraph detects: config, base URL, counts, labels, what the full run leaves out | `waygraph info` (`--verbose` lists the flows, Blocks and variables; `--json`) |
| run every flow as a test (but what a label leaves out) | `waygraph test` (`--specs` for Playwright spec files) |
| run a group of flows, one after another, each with its own video | `waygraph run --label auth` (`demo --label showcase`, `--video`) |
| run a group of flows as tests, in parallel | `waygraph test --label auth` |
| see what a test would do before it runs: lanes, waits, what each flow needs | `waygraph test --plan` (`--json`, `--label`, `--workers`) |
| one run's include / exclude | `waygraph test --include smoke`, `--exclude flaky` |
| run everything, what a label leaves out too | `waygraph test --all` |
| the flows spread over the config's `baseUrl` list (clones of the app) | `waygraph test` · `waygraph run --label a` ([Parallel over environments](../guides/running#parallel-over-environments)); `--base-url <one>` pins the run to one |
| set up what the config requires on this machine (browsers, extensions, the demo's voice, `.env` entries) | `waygraph install [--update] [--with-deps]` |
| coding-agent files | `waygraph agent-dive --loop claude` (also `opencode`, `cursor`, `vscode`) |
| print a skill | `waygraph --skill` · `--skill-pilot` · `--skill-pilot-blind` · `--skill-convention` |

`waygraph --help` prints every flag.

## Recipes

### Detect / drive the surviving tab after a run

The default run closes the page it opened, and a page you hand in via `options.page`
survives. For a flow that must BE the surviving tab after it returns (an interactive
demo, a hand-back to a caller), ask for the page back explicitly:

```typescript
const { result, page } = await registerFlow.run(context, mem, { closeOnFinish: false });
// `result.__state` reached the terminal Checkpoint; `page` is still open where the
// flow left it - the caller keeps driving it, and closes it whenever IT is done.
```

### Capture a popup (`target=_blank` click)

Frameworks and email UIs routinely rewrite links to `target="_blank"`, so a click that
"should navigate" actually opens a second, engine-invisible tab. Until a second real use
case promotes this to an engine API, capture it in userland with a context-level page
event armed before the click that is expected to open exactly one popup:

```typescript
let popup: Page | undefined;
context.once("page", (p) => { popup = p; });
await linkHandle.click();          // the block that causes the popup (e.g. the
                                    // MailHog email's real verify link)
if (popup) {
  await popup.waitForLoadState();  // fully loaded before calling into the engine
  await verifyLinkFlow.run(context, mem, { page: popup, closeOnFinish: false });
  // popup is now the caller's page - close it when done, or leave it as the
  // surviving tab of a demo.
}
```

`context.once` (not `.on`) guarantees a second stray popup won't re-fire the handler and
clobber your handle; if a page truly can open more than one popup, this recipe needs to
collect them instead. The popup is a normal Playwright `Page` from the same context, so
anything `Flow.run(context, mem, { page })` can drive is available to keep driving here,
and `closeOnFinish: false` hands it back into your ownership instead of the run closing
it out from under you.
