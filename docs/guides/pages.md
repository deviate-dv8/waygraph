# Pages

A page is one object that says how to open a page of your app, what it shows and what you can do there. You write it once,
and every [flow](/guides/flows) that visits the page uses it.

```ts
// src/map/(main)/(app_base)/home/_page.block.ts
export const HomePage = definePageBlock({
  name: "page-home",
  checkpoint: "Home",
  url: "/home",
  verify: [Trait.visible(HomeSel.catalog)],
  read: (ctx) => ({
    cartCount: ctx.page.number(HomeSel.cartCount),
    items: ctx.page.list(HomeSel.item, (row) => ({
      name: row.text(".name"),
      inCart: row.visible("button.remove"),
    })),
  }),
  do: (self) => ({ addItem: addItem(self), clearCart: clearCart(self) }),
  expects: (self) => ({
    empty: self.check(
      "the cart is empty",
      ({ cartCount }) => cartCount === 0,
    ),
  }),
});
```

| Key | Says |
|---|---|
| `name` | what runs and errors call it |
| `checkpoint` | the page's name; flows, the map and Studio use it |
| `url` | how it opens (a path, or a function of [mem](/guides/data)). A `click` instead opens it by clicking something that is already on the page |
| `verify` | what must be true when you arrive: the page is really there |
| `read` | what the page shows, as typed data |
| `do` | what you can do there |
| `expects` | what a scenario can expect there |

A flow imports the page, not its parts: `HomePage`, `HomePage.do.addItem`, `HomePage.read.cartCount`.

## What it shows: `read`

`read` returns a reader for each thing the page shows. Their types come from the readers, so nothing is declared twice:
`HomePage.read.cartCount` is a number and `HomePage.read.items` is a list of `{ name, inCart }`.

| `ctx.page.` | Gives |
|---|---|
| `text(sel)` · `texts(sel)` | the text of the first match · of every match |
| `number(sel)` | the first number in the text (`"$1,299.00"` is `1299`) |
| `attr(sel, name)` · `value(sel)` | an attribute · a form field's value |
| `visible(sel)` · `count(sel)` | whether any match is visible · how many match |
| `list(rowSel, row => ({ … }))` | one object per row |
| `table(sel, { field: "Header" })` | one object per table row, by column header |
| `fn(async (page, mem) => value)` | anything else |

A read takes the page as it is and never waits; the checks are what wait. Each field is one round trip, however many rows it has.
A field the page doesn't show is missing, and a check on it says so.

The same data is in the [run log](/reference/run-log) after every step, in Studio, and in a live [Pilot](/guides/agents) session, so an agent
doesn't parse the DOM.

## What you can do: `do`

A Method is one action, in its own file in the page's `_methods/` folder:

```ts
// home/_methods/add-item.method.block.ts
export const addItem = (self: PageHandle<"Home">) =>
  self.method({
    name: "add-item",
    requires: [DemoKeys.selectedItem],
    async act(page, _input, mem) {
      await page
        .locator(HomeSel.addBtn(mem.get(DemoKeys.selectedItem).id))
        .click();
    },
    verify: (): Trait[] => [
      HomePage.check("the item in the cart", ({ items }, mem) =>
        items.some(
          (i) => i.inCart && i.name === mem.get(DemoKeys.selectedItem).name,
        ),
      ),
    ],
  });
```

- **One action per Method.** Fill a field, click, submit: three Methods. `waygraph check` warns on one that fills twice or fills
  and clicks.
- **A Method stays on its page** unless it says where it goes: `to: "Docs"` lands on another page by its name. When it can land in
  several places (a wrong password stays on the login page), write `to: ["Inventory", "Login"]` and a `lands(page)` that says which.
- **`verify` is the Method's own check:** its action took effect. It is true wherever the Method is used.
- **Keep Methods general.** `fill-email` is a Method; `fill-email-for-lockout` is a scenario. Vary the scenario with mem and the
  step's `expect`.
- **A Method with parameters** takes what the scenario chooses: `self.method((text: string) => ({ async act(p) { … } }))`, used as
  `HomePage.do.search("MCH-0111")`.
- **A one-line Method** can sit in the page's `do` instead of its own file.

## What a scenario can expect: `expects`

Expectations are checks that are true in some scenarios and not others. Put one on the page when several flows reuse it:
`self.check(why, (read, mem) => boolean)` reads what the page shows. [Checks](/guides/checks) says how `verify` and `expect`
differ.

## Selectors

Selectors live in the page's `_sel.ts`, never in a flow:

```ts
export const LoginSel = {
  // a plain string is always fine
  username: "#user-name",
  // or a typed builder
  loginButton: sel.role("button", { name: "Login" }),
  errorBanner: sel.testId("error", { attribute: "data-test" }),
  // or a function
  addBtn: (id: string) => `[data-test="add-to-cart-${id}"]`,
};
```

Start with a plain CSS selector: an id, a class or `[data-testid=…]`. `waygraph check` warns on a selector written inline in a
Method, and on a regex or XPath one.

`sel.*` builds the same strings Playwright's `getBy…` methods use, typed from Playwright's own types, so a wrong role or option
is a compile error instead of "element not found": `sel.role`, `sel.testId`, `sel.text`, `sel.label`, `sel.placeholder`,
`sel.altText`, `sel.title`, `sel.css` and `sel.within(parent, child)`. A `sel.*` entry is a string like any other, so it works
everywhere a selector does.

## Opening a page

| Write | For |
|---|---|
| `url: "/home"` | a fixed address |
| `url: (mem) => \`/orders/${mem.get(OrderKeys.id)}\`` | an address built from mem |
| `url: "/requests/:id"` | a param: `.gotoPage(Request.go({ id: 42 }))` opens `/requests/42`; leaving `id` out doesn't compile |
| `click: Sel.cartLink` | a page opened by clicking something already on the page |
| `from: [Dashboard]` | a page you can only reach from those pages (after signing in). Left out: from anywhere |
| `query: ["tab"]` | a tab or filter kept in the address: `Page.go({ tab: "files" })`, `Page.setQuery({ tab: "signers" })` |
| `frame: "#embed"` | a page inside an iframe: its selectors need no prefix |

## The pieces under a page

A page is made of **Blocks**: the page itself, its Methods and its expectations. You rarely write one by hand. A few are
written on their own:

| Block | Made with | When |
|---|---|---|
| Method | `self.method(…)` in a page, or `defineMethodBlock` | an action; the second form for one several pages share |
| Nav | `defineNavBlock` | a way between pages that isn't a page's own address (a menu entry) |
| Expect | `defineExpectBlock` | a named expectation you reuse in many `expect` lists |
| API | `defineApiBlock` | an HTTP call, no page ([API calls](/guides/api)) |
| Given | `defineGivenBlock` | a precondition ([Preconditions](/guides/preconditions)) |

Only a Nav or a page with a `url` or `click` navigates. `page.goto` anywhere else is flagged by `waygraph check`.

## Generate a page

```sh
npx waygraph gen page login --read error --do fillEmail,submit
npx waygraph gen method login fillPassword
```

This writes `_page.block.ts`, `_sel.ts` and one file per Method, in the same shape every time. Every selector is `"TODO"` until
you fill it in, and `waygraph check` lists the ones left. [Project layout](/guides/project) explains the folders.

## Screenshots

`screenshot: true` on a page takes a picture as the last thing in every step that lands on it. They are kept with the run and
shown on the page's map node in [Studio](/guides/studio).
