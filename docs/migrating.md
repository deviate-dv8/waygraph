# Moving a project forward

Before 1.0.0 a minor version can change syntax. This page is how to update a project, how to move a freeform layout onto the
Map, and where the removed forms are listed ([Deprecated and removed](./deprecated)).

## Keeping it up to date

```sh
npm install waygraph@latest
npx waygraph install                                  # what the new version needs (a newer browser, voice model)
npx waygraph upgrade                                  # dry run: lists new and changed scaffold files
npx waygraph upgrade --skills                         # refresh .agents/skills
npx waygraph upgrade --codemod keys                   # rewrite code a release changed (see Deprecated and removed)
```

The codemods are `keys`, `flows`, `checkpoints`, `lands`, `ff`, `chain`, `pages` and `expect`; [Deprecated and removed](./deprecated)
says which release needs which.

## Updating a project

`npm install waygraph@latest` updates the framework, but the scaffold files copied at `init` stay as they were.
`waygraph upgrade [project]` compares the project with the scaffold shipped in the installed waygraph and lists
**new** files, **differing** files and a stale `waygraph` dependency. It is a dry run until you pass `--apply`.
Only the paths you name are copied (a real project usually deletes parts of the demo), and differing files are
replaced only with `--overwrite`; `--diff` prints what changed. For example:

```
waygraph upgrade "src/map/(external)/hoppscotch" src/flows --apply
```

`waygraph upgrade --skills` refreshes the agent skills in `.agents/skills` to the installed waygraph's (they are waygraph's own text, so it overwrites them). Shared files such as `src/states/*.ts` usually differ too, so review them with `--diff` and merge by hand.

## From a freeform layout to the Map

"Router" isn't a separate mode to turn off - it's this project's own name for today's
freeform, folder-organized style (`src/blocks/<slug>/`, any nesting, any file names).
Migrating means moving those files under `src/map/(group)/<page-slug>/` with verbatim
URL-matching names, nothing more - no engine change, no new Block helpers, no flag to flip.
Do it incrementally: the two styles coexist in the same project (and even the same Flow) with
no special-casing, since `discoverGraph`/`loadBlockLibrary` only ever match the `.block.ts`
filename pattern, never folder depth or naming.

1. **List every real URL your NavBlocks/PageBlocks already navigate to.** For each one with a
   static string `url`, note its real path. For each one that's `click`-based (no `url` field
   at all) or a dynamic `(mem) => string` function, note that too - neither is statically
   checkable by `waygraph map`, so they can go wherever makes sense; only a literal string
   `url` is verified.
2. **Pick your group(s).** `(main)/(app_base)/` for the app's pages (organizational only, never
   part of a Checkpoint tag), `(main)/(api)/` for its API Blocks, a `(main)/(<tenant>)/` per subdomain when the
   app is multi-tenant; `(external)/` for genuinely cross-origin Blocks (mail tools,
   third-party embeds) - verify with the real URL, not the folder's own current name, since a
   folder can already be mis-grouped (a real bug this session found: a project's own
   `(external)/docs/` was actually same-origin the whole time).
3. **Create `src/map/(group)/<verbatim-url-segments>/` per Checkpoint**, `git mv` each
   Block/Sel file in, and rename the fixed ones: `nav.block.ts` -> `_nav.block.ts`,
   `page.block.ts` -> `_page.block.ts`, your selector file -> `_sel.ts` (drops its slug - now a
   fully fixed name), `methods/` -> `_methods/` (contents keep their own names unchanged).
   **Two Checkpoints sharing one real URL** (a DOM-state distinction, not a URL one - e.g. a
   "joined" vs "not joined" variant of the same page) can't both use the bare fixed names in
   one folder; give each pair a slug prefix instead (`app-home._nav.block.ts` /
   `in-pool._nav.block.ts`, or similar) rather than nesting either under its own subfolder
   (that would add a folder segment the real URL doesn't have, and fail step 5).
4. **A dynamic per-instance URL** (a real chat/order/ticket id, not a fixed route) - if it's
   currently a plain string constant, wrap it as `url: () => thatConstant` instead. A bare
   string is always treated as a real, checkable static route; a function is correctly treated
   as dynamic/non-canonical and skipped, matching how you'd actually navigate a real instance of
   it in practice anyway.
5. **Fix every import** the moves break (states/mem-key paths change depth; sibling
   nav/page/methods imports need their new `_`-prefixed names) - let the compiler do this for
   you: `tsc --noEmit` if the project has one, otherwise `waygraph check [project]` and
   `waygraph graph [project]` (both do real dynamic imports of every Block file and report
   import failures by name) are just as effective a proof.
6. **Run `waygraph map [project]`.** Exit 0 / "0 violations" is the actual finish line - not a
   subjective review. A remaining violation names the exact file, its real folder path, and the
   real URL it doesn't match; fix the folder, not the check.
7. **Diff `waygraph graph`'s node/edge/skipped/orphan counts against before the move.** A pure
   migration changes zero Block behavior - if a count changed, something broke in transit
   (a bad import silently dropped a Block from discovery is the usual cause), not something to
   wave off as "close enough."

Once the folder structure is settled, build Flows over these Blocks with
[`map()`](./guides/flows) - it can't silently accept a Block that isn't
really a Nav/Page/Method from this package's own factories.
