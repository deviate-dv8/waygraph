# What is Waygraph?

Waygraph is a layer on top of [Playwright](https://playwright.dev) for end-to-end tests. You describe each page of your
app once: how to open it, what it shows, what you can do on it. Then you write each test as a **flow**, a short list of
the pages it visits and what it expects on each.

```ts
export const shopFlow = engine
  .map({ title: "Shop and check out", as: StandardUser })
  .gotoPage(Inventory)
  .method(Inventory.do.addToCart, { expect: [Menu.read.cartCount.is(1)] })
  .gotoPage(Cart)
  .gotoPage(CheckoutInfo)
  .method(CheckoutInfo.do.submit)
  .method(CheckoutOverview.do.finishOrder);
```

Read it aloud: *the shopper opens the inventory, adds an item and expects one in the cart, goes to the cart and the
checkout, submits and finishes the order.*
A QA who doesn't write code can follow it, and it fails with a message in the same words.

## What you get

- **Flows that read like the scenario.** The selectors, waits and plumbing live in the page, not in the test.
- **TypeScript on your pages.** A [flow](/guides/flows) can't jump from the login page to a page you can only reach after signing in. What a
  page shows is typed: `Menu.read.cartCount` is a number.
- **One way to run it every way.** The same flow runs headless (`run`), as a Playwright test (`test`), as a narrated
  step-by-step demo (`demo`) and with a video (`--video`). [Running flows](/guides/running) says which to use when.
- **Tools that read your project.** `waygraph studio` draws your pages and flows in the browser, and `waygraph check`
  lints them.

## What it asks of you

A few rules, the same in every waygraph project, so anyone (or any coding agent) who knows one project knows where
things are:

- A page lives in a folder named for its address, with the same file names in every folder.
- Selectors live in the page's `_sel.ts`, not in tests.
- One action per Method: fill, click, submit are separate.
- A step's own check (`verify`) is separate from what the scenario expects (`expect`).
- Test data is named (a [mem](/guides/data) key), never hidden in a function.

[Project layout](/guides/project) lists them with the reason for each, and what enforces it.

## Is it for you?

It pays off when an app has many pages and many tests: dashboards, internal tools, apps with roles. It's not worth it for a
handful of smoke tests of one page; plain Playwright is simpler there. [Do I need this?](/need-this) lists what a blog, a
form app, a single-page app and a multi-tenant app each use.

Already have page objects? [Waygraph and the page object model](/page-objects).

## Next

[Quick start](/quickstart) takes two minutes.
