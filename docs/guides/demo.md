# Demo and recording

::: tip You need this when
you want to show a [flow](/guides/flows) to a person (a stakeholder, a QA lead), record it as a video, or narrate it. Tests don't need it.
:::

`waygraph demo` plays a flow one step at a time in a browser, with a panel that says what's next, rings around what each step
touches, captions and a checklist. It is the same flow `run` and `test` play.

```sh
waygraph demo checkoutFlow                  # press Next for each step
waygraph demo checkoutFlow --auto-next      # advances by itself
# unattended, recorded, headless
waygraph demo checkoutFlow --auto-play-video
```

## What a step shows

Before a step the panel lists what it expects. After it, a card says how it went:

- **Expected:** each expectation in words, ticked in turn, or crossed with what the page showed.
- **Now shows:** what the page's `read` gives that changed (`cart.count 0 > 1`).
- **API calls:** each HTTP call the step made, with a filter when there are many ([API calls](/guides/api)).

The card keeps to a third of the screen and each list scrolls, so it never pushes the caption up or squeezes the panel.
Rings show what the step's checks looked at, labelled in words. A failed step shows a fail panel with Retry and Stop.

When the steps end, a card says the demo is done and how it went, and stays a moment so a recording ends on it.

## Narrate in the flow

Pages and Methods stay neutral. A flow narrates a step where it uses it, by chaining **stubs**, so two flows can tell the same
Method's story differently:

```ts
const SubmitLogin = Login.do.submit
  .stubBefore((ctx) =>
    ctx.ui.ring("submit", {
      selector: LoginSel.loginButton,
      label: "Sign in",
      tag: "GATE",
    }),
  )
  .stub((ctx) =>
    ctx.ui.ring("badge", {
      selector: InventorySel.list,
      label: "Signed in",
      tag: "AC",
      duration: true,
    }),
  );

export const loginFlow = engine
  .map()
  .gotoPage(Login.stubBefore((ctx) => ctx.ui.title("Sign in")))
  .method(SubmitLogin);
```

| Stub | Runs | Show |
|---|---|---|
| `stubBefore` | before the step acts | what it will touch |
| `stub` | after it lands and its checks pass | the proof |
| `stubOnError` | when it fails | what was on screen at the failure |

A stub that throws fails its step, so a typo shows on the fail panel instead of the narration quietly missing.

| `ctx.ui.` | Paints |
|---|---|
| `ring(id, { selector, label, detail?, tag?, tone?, duration? })` | a ring around an element, with a caption |
| `title("Checkout")` | the banner at the top |
| `caption("Enter the first name")` · `hideCaption()` | a narration card at the bottom |
| `todos(id, items, { title, index })` | a floating checklist (acceptance criteria, say) |
| `slides([{ caption, selector? }, …])` | several captions in turn, each waiting for Next |
| `device("mobile")` · `zoom(1.5)` | the page at a phone size, with touch · zoomed in |
| `showNetworkTab()` · `showCalls()` | the network panel · the step's first call in the modal |

Everything a demo shows goes through `ctx.ui`. Don't build banners or highlights in the page yourself: it changes the page under
test, and `waygraph check` warns on it. The overlay stays through a navigation.

## Pace

| Setting | Where |
|---|---|
| the whole demo | `--fast`, or `demo: { pace: "fast" }` in the config |
| one flow | `map({ demoPace: "slow" })` |
| one step | `{ pace: "blitz" }` on the step |
| a group of steps | `{ ff: true }` on each: one panel, full speed |

Paces are `"blitz"`, `"fast"`, `"normal"`, `"slow"`, or a number. `--ff-disabled` opens every fast-forward group, to see which step broke.

## What the overlay shows

Everything is on by default. An audience that only needs the app, the cursor and the captions can do without the rest:

```ts
// each is on unless set false
demo: {
  overlay: {
    banner: false,
    panel: false,
    checks: false,
    todos: false,
    calls: false,
  },
},
```

A flow says its own over the config's with the same keys: `map({ overlay: { calls: false } })`. The cursor, the typing, the rings on what a
step clicks and the captions always show.

A demo locks the page against stray clicks; a small **locked** chip in the corner unlocks it.

## Record a video

```sh
waygraph demo checkoutFlow --video --auto-next
waygraph run --label showcase --video      # one video per flow, headless
```

`--video [dir]` records a `.webm`. A flow's `map({ video: "auth/{label}/{title}" })` says where it's saved.

### Voice-over

A recorded demo can speak its narration. Give it a voice in the config; each caption, slide and (with `steps: true`) step description is spoken as it
shows, and the video gets the speech as audio and a `.vtt` subtitle file:

```ts
demo: { voice: { speaker: kokoroVoice(), steps: true } },
```

```sh
# once per machine: the voice and its model (~350 MB, in waygraph's cache)
waygraph install
```

| Speaker | |
|---|---|
| `kokoroVoice()` | [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M): natural, local, CPU is enough |
| `commandVoice("piper --model x.onnx --output_file {out}")` | any local text-to-speech command |
| `openAIVoice({ voice: "nova" })` | an OpenAI-compatible speech API (`OPENAI_API_KEY`) |

Lines are spoken one at a time and auto-advance waits for each to end, so a slow voice makes a longer video, not a clipped one. Each
line is made once per voice and text and cached in `.waygraph/voice/`. It needs `ffmpeg`; without it the demo records silent and says why.
`--no-voice` records without the voice. Only a recorded demo speaks.

## Flags

| Flag | Does |
|---|---|
| `--auto-next` | advances by itself |
| `--fast` | shorter pauses and cursor moves |
| `--full` · `--mini` | every step as a chip · the compact panel |
| `--video [dir]` | records a `.webm` |
| `--auto-play-video` | `--auto-next --video`, headless (`--auto-play-video-head` with the browser visible) |
| `--split windows` | a flow with panes in windows side by side ([Split view](/guides/split-view)) |
| `--video-panes` | a flow with panes: also a video of each pane |
| `--compare as=a,b` | the flow twice, side by side, and where the two differ (`device=…`, `config=…` too) |
| `--data` · `--input` · `--replay` | the flow's data ([Data and mem](/guides/data)) |

`waygraph demo --help` prints every flag. `demo.appearance: "light" | "dark"` in the config pins the overlay's look so recordings
match on every machine.
