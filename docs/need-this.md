# Do I need this?

Waygraph has a small core and a lot of optional features. The core is **pages**, **flows** and **checks**. That is a complete
test suite. Everything else is there for apps that need it, and nothing else is required.

| | Blog or docs site | Form-based app | Single-page app, dashboard | Multi-role or multi-tenant app |
|---|---|---|---|---|
| [Pages](/guides/pages), [flows](/guides/flows), [checks](/guides/checks) | yes | yes | yes | yes |
| [`waygraph test`, `run`](/guides/running) | yes | yes | yes | yes |
| [Typed selectors](/guides/pages#selectors) (`sel.*`) | optional | optional | useful | useful |
| [Data and mem](/guides/data) | skip | when a flow needs a value | **yes** | **yes** |
| [Accounts](/guides/accounts) (sign in once, reuse) | skip | if there is a login | yes | **yes** |
| [Layouts and access](/guides/layouts) | skip | a shared header: yes | yes | **yes** |
| [Preconditions](/guides/preconditions) (`given`) | skip | when a test needs data first | yes | **yes** |
| [API calls](/guides/api) | skip | optional | useful | useful |
| [Labels and regression sets](/guides/regression) | when it grows | when it grows | yes | yes |
| [Parallel over environments](/guides/regression#parallel-over-environments) | skip | skip | at scale | at scale |
| [Split view](/guides/split-view) (two people at once) | skip | skip | rarely | when roles interact |
| [Demo and recording](/guides/demo) | any time | any time | any time | any time |
| [Waygraph Studio](/guides/studio) | any time | any time | any time | any time |
| [Agents and Pilot](/guides/agents) | optional | optional | optional | optional |
| [Mail](/guides/mail) (read an email in a test) | skip | if it sends mail | if it sends mail | if it sends mail |

## Why a single-page app needs more

A blog page is the same every time you load it. A single-page app keeps state in memory: who is signed in, what is in the cart, a
selected row, a wizard step. A flow has to carry that state from step to step and check it afterwards. That is what
[mem](/guides/data) is for: named values a flow reads and writes, with fake ones filled in by [mem stubs](/guides/data#stubs) so a
flow can run without you typing credentials.

If your tests never need to remember anything between steps, you don't need mem.

## A blog in five minutes

One page folder per route, one flow that visits them, and `expect` for what each page must show. Skip the rest of this
table until a test needs it:

```ts
export const readPostFlow = engine
  .map({ title: "Read a post" })
  .gotoPage(Home)
  .method(Home.do.openFirstPost, { expect: [Post.read.title.is("Hello")] });
```

Start with [Quick start](/quickstart), then [Pages](/guides/pages) and [Flows](/guides/flows).
