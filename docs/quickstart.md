# Quick start

You need Node 24 or newer. Waygraph uses your own copy of `@playwright/test` (1.40 or newer).

## Just look first

```sh
npx waygraph try demo
```

This plays a checkout on saucedemo.com, step by step, in a temporary folder. Nothing is written to your project.

## Create a project

```sh
npx waygraph init my-app
cd my-app
npm install
npx waygraph install     # the browser, and anything else the config asks for
npm test                 # passes offline, straight away
```

`init` writes a small project with a page, a few flows and their selectors, served from files so it works without a network.

## What you got

```text
my-app/
├── config/waygraph.config.ts          # base URL, devices, demo and run settings
├── src/
│   ├── map/(main)/(app_base)/         # the pages: one folder each
│   │   └── home/
│   │       ├── _page.block.ts         # how it opens, what it shows, what you can do
│   │       ├── _sel.ts                # its selectors
│   │       └── _methods/              # one action per file
│   ├── flows/                         # the tests
│   └── states/                        # shared test data (you may not need it)
└── tests/                             # plain Playwright specs, for what a flow can't say
```

Open `src/map/(main)/(app_base)/home/_page.block.ts`. A page says how it opens (`url`), what it shows (`read`) and what you can
do on it (`do`):

```ts
export const HomePage = definePageBlock({
  name: "page-home",
  checkpoint: "Home",
  url: HOME_URL,
  verify: [Trait.text(DemoSel.title, "Hello Waygraph"), Trait.visible(DemoSel.catalog)],
  read: (ctx) => ({
    cartCount: ctx.page.number(DemoSel.cartCount),
    items: ctx.page.list(`${DemoSel.catalog} li.item`, (row) => ({ name: row.text(".name"), inCart: row.visible("button.remove") })),
  }),
  do: (self) => ({ addItem: addItem(self), removeItem: removeItem(self), clearCart: clearCart(self) }),
});
```

Then `src/flows/home/cart.flow.ts`. A flow is the page names and what it expects:

```ts
export const homeCartFlow = engine
  .map({ title: "Shop: add, remove, clear", labels: ["shop"] })
  .gotoPage(HomePage)
  .method(HomePage.do.addItem, { expect: [HomePage.read.cartCount.is(1)] })
  .method(HomePage.do.removeItem)
  .method(HomePage.do.addItem)
  .method(HomePage.do.clearCart);
```

## Run it

```sh
npx waygraph run homeCartFlow      # headless, pass or fail
npx waygraph demo homeCartFlow     # a browser, step by step, with captions
npx waygraph studio                # your pages and flows, drawn, in the browser
```

[Running flows](/guides/running) says what each command is for.

## Watch it fail

Break something on purpose: in `home/_sel.ts`, change `cartCount` to a selector that matches nothing, then:

```sh
npx waygraph run homeCartFlow
```

A failure names the step, what the check wanted, what the page showed and where:

```text
add-item: check "read(home.cartCount)" didn't pass
  wanted  1
  saw     no value for home.cartCount
  on      /home/index.html ("Hello Waygraph")
```

Put the selector back and it passes.

## Next

- [Pages](/guides/pages): the page, line by line
- [Flows](/guides/flows): the steps and what a step can say
- [Do I need this?](/need-this): which features your app needs, and which you can ignore
- [The worked example](/saucedemo/): a bigger project on a live site
