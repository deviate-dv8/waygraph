# Layouts and access

::: tip You need this when
several pages share UI (a sidebar, a top bar, a cookie banner), or different people see different things. A site whose pages stand alone doesn't.
:::

Most apps wrap their pages in shared UI: a sidebar, a top bar, a user menu, a cookie banner. Waygraph has no separate
layout kind for it. A [Page Block](/guides/pages#the-pieces-under-a-page) can **cover** other pages, as a superstate does in a statechart: what it declares is valid
on every page it covers, and the map draws it as one box around them.

```mermaid
graph LR
  S[Dashboard<br/>covers: children] -->|links.documents| D[Documents]
  S -->|links.templates| T[Templates]
  D -.covered.- S
  T -.covered.- S
```

## Declare it

```ts
// src/map/(app_base)/dashboard/_page.block.ts
// the dashboard is a page, and the shell of everything below it
export const Dashboard = definePageBlock({
  name: "page-dashboard",
  checkpoint: "Dashboard",
  route: "folder",
  covers: "children",

  // links valid on every covered page:
  // one declaration instead of a Nav per page
  links: (self) => ({
    documents: self.link({ to: "Documents", click: Sel.documents }),
    // who sees it
    templates: self.link({
      to: "Templates",
      click: Sel.templates,
      for: [Admin],
    }),
    // the page above, in the site map
    up: self.link({ to: "parent", click: Sel.backCrumb }),
  }),
  // what every covered page shows
  read: (ctx) => ({ user: ctx.page.text(Sel.userMenu) }),
  // what can appear on any of them
  interrupts: {
    sound: {
      when: Sel.soundModal,
      do: (page) => page.locator(Sel.notNow).click(),
    },
  },
});
```

- `Dashboard.links.documents` is a Nav: `.gotoPage(Dashboard.links.documents)` from any covered page, typed, with
  autocomplete on the link names.
- `covers: "children"` is every page under the folder (nested shells stack). `covers: ["Documents", "Templates"]` names
  pages wherever they live (saucedemo's burger menu is on every page but the login page, which shares its folder).
- A shell with no page of its own leaves out `checkpoint`: `definePageBlock({ name: "menu", covers: [...], links })`.
- `opens: Sel.menuButton` is the button of a menu that hides its links: a link clicks it first when it isn't in the window.
- `read` is read on every covered page; its keys are `Dashboard.read.user`, `readAs` names it in the [run log](/reference/run-log).

A link type-checks from any page. When it runs, it checks first that the page the [flow](/guides/flows) is on is one the shell covers, and
fails before clicking, naming both:

```
menu-logout: check "on-menu" didn't pass before it acted
  wanted  a page menu is on (InventoryPage, ItemDetailPage, CartPage, …)
  saw     LoginPage: menu isn't on it, so menu › logout can't be clicked there
```

Route finding (`waygraph auto`, chains, the graph) plans with the pages each link runs from.

## Interrupts: what appears and gets in the way

A cookie banner, a "your session expires" warning, a survey: they show up on any covered page, at any moment, and cover
what a step is about to click. `interrupts` on the shell names each and what to do about it. While a step runs on a
covered page, whichever step is running isn't blocked: when `when` shows, `do` runs and the step goes on (Playwright's
locator handlers, installed per page). The run log gets an `interrupt` event, and the demo's card after the step says
"Handled on the way: shell: cookies". It is not a step and not a failure; a flow never mentions it.

A page in an iframe says `frame` on its own page (see [Pages](./pages#opening-a-page)), not on the shell.

## Breadcrumbs

A link with `to: "parent"` (`self.link({ to: "parent", … })`) goes to the page above the one it starts on, in the site map (the nearest page whose address
this page's extends): one declaration for every page the layout covers. `Trait.breadcrumbs(sel)` checks that the crumbs
lead to the pages above this one, in order, by their addresses, and names a missing or extra one:

```ts
verify: [Trait.breadcrumbs(CrumbsSel.link)]
// saw  missing /platform/plant
```

## Who sees what: `for`

`for: [accounts]` says who is given something; without it, everyone. It goes on a layout's links, on Methods (who has
the button) and on Page Blocks (who can open the page). It takes `account(...)` values, so a typo is a type error.

```ts
export const EquipmentRegistryPage = definePageBlock({
  name: "equipment-registry",
  checkpoint: "EquipmentRegistry",
  url: "/equipment",
  for: [Admin],
});
export const AddMachineBlock = defineMethodBlock({
  name: "add-machine",
  from: EquipmentRegistry,
  to: EquipmentRegistry,
  for: [Admin],
  async act(page) {
    /* … */
  },
});
```

- `waygraph test --flows` adds one **access test** per [account](/guides/accounts) (`access › planner`, tagged `@access @planner`): signed
  in as it, each layout shows exactly the links it's given, and each page it isn't given doesn't open. 
- **Say how a page refuses.** A page given to some accounts says what the app shows the others, as [Traits](/guides/checks#built-in-traits):
  `definePageBlock({ for: [Admin], refused: [Trait.url({ pathname: "/403" })] })` (a redirect, a message, content that must be
  gone: `Trait.absent`, or your own Trait). The access test then asserts that refusal on the screen instead of assuming one
  because the page didn't open: a page that renders for the wrong account, or refuses some other way, fails it. Without
  `refused`, the access test only checks that the page doesn't open, and says in its annotations that any failure passes.
  A flow that tries it on purpose is [`.refused()`](#refused-a-negative-case).
- `waygraph check` flags a flow that runs as an account (`map({ as })`) and uses a link, Method or page that account
  isn't given.
- [Waygraph Studio](/guides/studio) draws a shell once, with a line to each page its links lead to, and can show the map as one account sees
  it. See [Waygraph Studio](./studio).

## In a page or in a shell?

- On one page: the page's own Page Block (`do`, `read`, `expects`).
- On many pages, the same: a page that covers them. Never a list of pages on each Nav, and never the same link on each page.
- Who sees it: `for`, beside what it's about. A role is the accounts that share a `for`.

## Refused: a negative case

A scenario that opens a page it must not reach (an admin screen as a viewer, a signed-out catalogue) says how the app turns it
away, as Traits, and where the person ends up:

```ts
export const viewerRefusedFlow = engine
  .map({
    as: Viewer,
    title: "A viewer can't open the admin screen",
    labels: ["rbac"],
  })
  .refused(Admin, Login, [
    Trait.url({ pathname: "/login" }),
    Trait.visible(LoginSel.notice),
  ])
  // typed, and played, as being on Login from here
  .method(Login.do.fillUsername);
```

- **The Traits define the refusal**, whatever the app does: a redirect (`Trait.url`), a message (`Trait.visible`), content that must
  be gone (`Trait.absent(AdminSel.heading)`), or your own Trait. Every one must hold.
- **Nothing is assumed.** The page's own arrival checks don't run, and a thrown error (a timeout, a crash) fails the step. Only a
  check that was evaluated and held is evidence. An app that renders the page anyway fails the step unless you wrote `Trait.absent` for its content.
- **Refused in place:** name the same page twice: `.refused(Admin, Admin, [Trait.visible(Sel.denied), Trait.absent(AdminSel.heading)])`.
- **At least one Trait** is required: a refusal that asserts nothing is not a test.
- **`waygraph check`** doesn't count a refused step as "using a page the account isn't given", and warns if the account *is* given
  the page, since the refusal could never be right.
