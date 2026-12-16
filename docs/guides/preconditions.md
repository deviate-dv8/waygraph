# Preconditions

::: tip You need this when
a test can only pass or fail if the world is in a certain state first: a tenant exists, a record is waiting for approval, the
database is empty. If your [flows](/guides/flows) start from whatever the app already has, you don't.
:::

A precondition is the setup a scenario depends on but isn't about. You list it on the flow with `given`, and it plays before the
first step:

```ts
export const approveRequestFlow = engine
  .map({ as: Approver, given: [SeedTenant, SeedPendingRequest] })
  .gotoPage(Requests)
  .method(Requests.do.approve);
```

The steps stay the scenario. How the data gets made is up to you: a factory, SQL, a seed script, a CLI, a request.

::: warning Label them strictly
A precondition is where the hard code lives: database access, factories, SQL, scripts, tokens. It is also the part of a test a reader most needs to see, because it says the flow depends on state outside the app's pages. So a [Given Block](/guides/pages#the-pieces-under-a-page) is always marked as one, and never hidden among page code:

- **One place:** `src/map/(main)/(given)/`, one file per fact, named `*.given.block.ts`. Never in a page's folder, never inside a Method or a flow.
- **A name that says what it does:** `seed-tenant`, `create-pending-request`, `empty-the-registry`.
- **A `description` in the scenario's words:** "A request is waiting for approval". It is what [Studio](/guides/studio) and the demo show for the step.
- **An `undo`** for everything it makes, so a run leaves the app as it found it.
- **Listed on the flow, at the top:** `given: [...]` in `map({ … })`, so reading a flow tells you what it assumes before you reach its first step.

Studio draws a precondition with its own icon and colour, and `waygraph manifest` lists each flow's `given`, so the dependence on seeded data is visible without reading code.
:::

## Write one

A precondition is a **Given Block**: code with no page and no browser step.

```ts
// src/map/(main)/(given)/seed-pending-request.given.block.ts
export const SeedPendingRequest = defineGivenBlock({
  name: "seed-pending-request",
  description: "A request is waiting for approval",
  // the mem keys run fills
  sets: [RequestId],
  run: async (mem) =>
    mem.set(RequestId, (await factories.request({ status: "pending" })).id),
  undo: async (mem) => db.request.delete(mem.get(RequestId)),
  // optional: already there? skip run and undo
  ready: async () => false,
});
```

| Key | Does |
|---|---|
| `run(mem)` | makes it. Put what the steps need (an id, a name) in [mem](/guides/data) |
| `undo(mem)` | puts the world back, after the flow, pass or fail, last given first. Its failure is reported and never fails the flow |
| `ready(mem)` | true when it already exists: `run` and `undo` are skipped |
| `sets` | the mem keys `run` fills; a step that needs them doesn't need the run to supply them |

## What happens

- Preconditions play in the order listed, before the first step, and move nothing: the first step starts where it would have without them.
- What they make reaches the steps through mem.
- `undo` plays for the preconditions that started, in reverse order.
- A precondition that throws **blocks** the flow: no step plays, the run fails with `WG_GIVEN_FAILED` naming it, and the scenario
  is never judged.

An API Block or a Method can also be listed in `given`; an API call that answers with an error status fails unless it has its
own `verify`. Use that when the seed really is an HTTP request.

## Share them

A list that several flows use is a named group:

```ts
export const signedUpTenant = engine.given("signed-up-tenant", [
  SeedTenant,
  SeedProject,
]);

engine.map({ as: Approver, given: [signedUpTenant, SeedPendingRequest] });
```

Groups nest, and a precondition named twice plays once. The name appears in Studio; flows use the exported value, not the string.

## Cleanup that isn't a precondition

`.finally(block)` runs a cleanup step at the end of a flow, pass or fail, for what the flow itself made (a user it signed up).
Use `undo` for what you seeded; use `.finally` for what the steps created.
