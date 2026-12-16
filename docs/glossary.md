# Glossary

The words the docs use, each in a line, with where to read more. Pages link a term the first time they use it.

## Checkpoint

A place the app can be: a page with its own address. A Block says which Checkpoint it starts on and which it ends on, and TypeScript checks a flow never skips between unrelated ones. What changes on a page (an item in the cart) is what the page shows, not another Checkpoint. [Pages](/guides/pages)

## Page

The one place everything about a page lives: how it opens, what it shows (`read`), what you can do there (`do`) and what a scenario can expect there (`expects`), with its selectors beside it. [Pages](/guides/pages)

## Block

One piece a flow is made of, doing one thing: opening a page (a **Nav**), acting on it (a **Method**), expecting something (an **Expect Block**), calling the app's API (an **API Block**), or setting the world up (a **Given Block**). A page holds its own. [The pieces under a page](/guides/pages#the-pieces-under-a-page)

## Flow

A test: the pages it visits in order and what it expects on each, written with `engine.map()`. A flow reads like the scenario. [Flows](/guides/flows)

## Step

One Block played in a flow. Every step goes through the same phases (precondition, act, verify, expect, read, screenshot). [What one step does](/guides/running#what-one-step-does)

## Mem

The data a run carries, as typed keys: a credential, the item being added, a link read from an email. A **mem stub** is a fake value on the key, so a flow runs with nothing passed by hand. [Data and mem](/guides/data)

## Trait

A check: a page shows this text, this address, this element. `verify` is a step's own Traits; `expect` is the scenario's. [Checks](/guides/checks#built-in-traits)

## Read

What a page shows, as typed data, read after every step: the cart count, the rows of a table. [What it shows](/guides/pages#what-it-shows-read)

## Account

A person the app knows: how they sign in, what their data is, how long their session lasts. A flow `as` an account starts signed in. [Accounts](/guides/accounts)

## Label

A name on flows that picks them for a run (`--label auth`), groups them, makes them wait for others, or leaves them out of the full run. [Labels](/guides/regression#labels)

## Precondition

Setup a scenario depends on but isn't about (a tenant exists, a record waits for approval), made by a Given Block before the first step and undone after. [Preconditions](/guides/preconditions)

## Layout

A page that wraps the pages under its folder: a menu, a sidebar, breadcrumbs. What every covered page shares is declared once on it. [Layouts and access](/guides/layouts)

## Interrupt

Something that can appear on any page and gets in the way (a cookie banner, a session warning). A layout handles it wherever it shows up. [Interrupts](/guides/layouts#interrupts-what-appears-and-gets-in-the-way)

## Pane

One of two or more pages a flow plays at once: two people side by side, or the app and a mail catcher. [Split view](/guides/split-view#panes)

## Run log

Every run writes its steps, checks, reads, screenshots and calls to `.waygraph/runs/<runId>.jsonl`. Studio reads it. [Run log and manifest](/reference/run-log)

## Manifest

The project as data: its pages, Blocks, flows, accounts and labels, from `waygraph manifest`. [The manifest](/reference/run-log#the-manifest)

## Studio

Waygraph Studio: the project in the browser, with its map, flows, runs and a button to play any flow. [Waygraph Studio](/guides/studio)

## Pilot

A live session for an agent: a browser, the project's graph and a snapshot, driven by id. [Agents](/guides/agents)
