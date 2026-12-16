# Accounts and sign-in

::: tip You need this when
your app has a login and many [flows](/guides/flows) start signed in. A site with no login doesn't need accounts.
:::

An account is a person the app knows: a name, and the flow that signs them in. A flow that starts signed in says as whom:

```ts
// src/accounts/accounts.ts
export const StandardUser = account("standard-user", {
  signIn: loginFlow,
  ttl: "9m",
});

// a flow
export const cartFlow = engine
  .map({ as: StandardUser })
  .gotoPage(Inventory)
  .method(Inventory.do.addToCart);
```

The first flow `as` an account signs in by running its sign-in flow, then keeps the session (cookies and storage). Every later
flow as that account restores it instead of signing in again. Waygraph loads `src/accounts/` itself, so you import nothing for
its side effect.

```mermaid
graph LR
  F[flow as StandardUser] --> Q{a session still good?}
  Q -->|no| S[run loginFlow, keep the session]
  Q -->|yes| R[restore it]
  S --> N[the flow's first step]
  R --> N
```

## How long a session lasts: `ttl`

An app signs people out after a while. Tell the account how long, a little under the app's own timeout:

```ts
// "30s", "2h", "1d", or milliseconds
account("standard-user", { signIn: loginFlow, ttl: "15m" });
```

An older session signs in again. An account with a `ttl` also saves its session in `.waygraph/sessions/`, so the next run and
every test worker start signed in too, which matters when signing in is slow (a link sent by email) or rate-limited. Without a
`ttl` the session lasts as long as the process and is never saved.

- A saved session belongs to one account, one site and one person: a different base URL or a different person signs in again.
- The files hold cookies. `.waygraph/` is in the scaffold's `.gitignore`, and each file is readable only by you.
- `--fresh-sessions` (run, demo, test) signs every account in again. `WAYGRAPH_SESSIONS=0` turns saving off.

## A session the app ended early: `stillIn`

An admin signed the person out, or the server restarted. `ttl` can't know. `stillIn` is a list of checks that hold on the app's
start page (`baseUrl`) while the person is signed in:

```ts
account("planner", {
  signIn: loginFlow,
  ttl: "15m",
  stillIn: [Trait.visible(HeaderSel.userMenu)],
});
```

After a kept or saved session is restored, the checks run. If one fails, the old session is forgotten, here and on disk, and the
account signs in again, instead of the flow failing on its first step. A session just signed in isn't checked. It needs a start
page that differs when signed in (a dashboard, a user menu). If your start page is the login form either way, use `ttl`.

## One sign-in flow, several people

When one flow signs in several people (a magic link, by email), the account says who it is with `mem`, set right before it signs in:

```ts
const person = (email: string) => (mem: MemPage) =>
  mem.set(AuthKeys.recipient, { email });

export const PlanningOfficer = account("planning-officer", {
  signIn: loginFlow,
  mem: person("kat@example.com"),
});
export const Leadership = account("leadership", {
  signIn: loginFlow,
  mem: person("cesar@example.com"),
});
```

A flow `as` one of them needs nothing more, and whoever an earlier flow signed in as doesn't matter. A value given with `--data` still wins.

## Two people in one flow

A scenario with two sides (one requests, another approves) is one flow with two panes, each signed in as its own account:
[Split view](/guides/split-view).

## Who is given what

`for: [accounts]` on a page, a Method or a layout link says who may use it ([Layouts and access](/guides/layouts)).
`waygraph check` flags a flow `as` an account that uses something it isn't given.
