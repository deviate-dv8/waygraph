# Agents and exploring

Your [Blocks](/guides/pages#the-pieces-under-a-page) are also a menu. `waygraph auto` lets a person pick the next Block by hand; a **session** lets a coding
agent do the same, one JSON call at a time, using only Blocks you have already checked.

```mermaid
graph LR
  H[where am I?<br/>Checkpoint] --> M[menu: the Blocks<br/>that start here]
  M --> P[pick one]
  P --> R[it runs, verified]
  R --> J[reply: new Checkpoint,<br/>menu, what the page shows]
  J --> H
```

## By hand: `auto`

| Want | Command |
|---|---|
| a menu in the terminal | `npx waygraph auto --cli` |
| the same menu as a panel in the browser | `npx waygraph auto` |
| find a route from one [Checkpoint](/glossary#checkpoint) to another, then play it | `npx waygraph auto --blocks LoginPage OrderComplete` |
| try it on Sauce Demo, nothing written to your folder | `npx waygraph try auto` · `npx waygraph try auto:cli` |

The menu has **Methods** for this page, **Also on this page** (one row per item a Method lists in its `instanceOptions`, plus Add all /
Remove all), **Navigate** and **Go back**. Keys a Block needs come from `--data`, else the project's [mem stubs](/guides/data#stubs).

## For an agent: a session

A session is a browser that keeps running in the background. Every command takes its id and answers with JSON.

```sh
# browser + the whole graph + where it is; --data: whose keys (else mem stubs)
npx waygraph pilot start [--data '{...}']
npx waygraph pilot status  <id>                # the menu, no side effects
# run one Block (a menu index or a name); --data '{...}' sets keys first
npx waygraph pilot send    <id> submit-login
# find the route and play it, checking every step
npx waygraph pilot reach   <id> OrderComplete
# what the page shows (a page's `read`)
npx waygraph pilot read    <id> catalog.items
npx waygraph browser stop  <id>                # done
```

| Command | Answers |
|---|---|
| `status`, `send`, `reach` | the Checkpoint, the menu, `read` for the page it landed on, and `mem`: where each key's value came from (`data`, `stub`, `step`) |
| `read [path] [--where f=v] [--rows a:b]` | what the page shows, all of it or one part ([What a page shows](./pages#what-it-shows-read)) |
| `dom [--mode full] [--selector s]` | the accessibility tree (small), or the DOM (bounded) |
| `trace` | the Blocks this session ran and where each landed |
| `console` | console and network errors, and links or buttons no Block covers yet |
| `watch` | every step, read and snapshot as JSON lines, live |
| `resync` | where am I, checked again against the real page (after a person clicked around) |

## No Blocks yet: blind pilot

An agent can start on an app with no Blocks: act on the raw page, then write the Block it just used and pick it up
without restarting.

```sh
npx waygraph browser start --goto /login
npx waygraph auto goto  <id> /login
npx waygraph auto type  <id> "#username" "standard_user"
npx waygraph auto click <id> "#login-button"
# loads the Block files just written
npx waygraph auto reload <id>
```

## Session commands at a glance

| Prefix | Is |
|---|---|
| `waygraph auto` | the interactive picker (and the raw `click` / `type` / `goto`) |
| `waygraph browser` | sessions: `start`, `sessions`, `stop`, `attach` |
| `waygraph pilot` | `start` = `browser start` + the graph; then the same commands |

All three reach the same session by the same id. `browser sessions` lists the live ones; close every session you
start.

## Skills for coding agents

`waygraph init` puts three skills in `.agents/skills/`: **waygraph-convention** (where files go, how Blocks are
written), **waygraph-pilot** (driving a session) and **waygraph-blind-pilot** (starting from nothing).

```sh
# also opencode, cursor, vscode: planner / author / healer agents
npx waygraph agent-dive --loop claude
npx waygraph --skill-convention            # print a skill
# refresh them after updating waygraph
npx waygraph upgrade --skills
```

Every command and the session protocol (for a client of your own): [Pilot](../reference/pilot),
[CLI](../reference/cli).
