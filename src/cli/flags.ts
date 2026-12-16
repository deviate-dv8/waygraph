import { basename, relative, resolve } from "node:path";
import { helpLines, parseCommand } from "./args.js";
import type { OptionSpec } from "./args.js";
import { existsSync } from "node:fs";
import { walkDir } from "../manifest/scan.js";
import { exportedNames, parseSource } from "../manifest/source.js";
import { loadWaygraphConfig, useProjectBaseUrl } from "../runtime/waygraph-config.js";
import { envFlag, envString, setEnv } from "../engine/env.js";
import { parseViewport } from "../runtime/viewport.js";
import { chainSegments } from "../runner/plan/spec.js";

// ---------------------------------------------------------------------------
// CLI plumbing - run flags (flags beat WAYGRAPH_* env)
// ---------------------------------------------------------------------------

export interface RunFlags {
  step?: boolean;
  autoplay?: boolean;
  /** demo only: --auto-next + --video (+ step). */
  autoPlayVideo?: boolean;
  /** run/demo: show browser (WAYGRAPH_HEADED=1). */
  nonHeadless?: boolean;
  baseUrl?: string;
  title?: string;
  /** Set when --video present; empty string = default dir under project. */
  video?: string;
  /** Record without the config's voice-over (--no-voice). */
  noVoice?: boolean;
  /** Recording viewport, e.g. 1920x1080 (--video-viewport). */
  videoViewport?: string;
  /** How a flow with panes is shown: on one stage, or in windows side by side (--split). */
  split?: string;
  /** Also record each pane of a flow with panes (--video-panes). */
  videoPanes?: boolean;
  /** Play the flow twice, side by side, and say where they differ (--compare as=a,b). */
  compare?: string;
  /** Global Mem seed JSON (--data). */
  data?: string;
  /** Fill any requires key with no --data coverage from registerMemStub's registry (--mem-stub). */
  memStub?: boolean;
  noExpect?: boolean;
  /** Seed mem with what a recorded run seeded (--replay <runId>). */
  replay?: string;
  /** Every account signs in again, ignoring saved sessions (--fresh-sessions). */
  freshSessions?: boolean;
  /** The flow's input: JSON or @file (--input). */
  input?: string;
  /** run only: explore every .branch() path (runBranchRegression), cloning the session at each branch point. */
  allBranches?: boolean;
  /** --all-branches only: one shared session (no cloning) - follows the single live-dispatch path instead. */
  sharedSession?: boolean;
  /** Flow/chain spec from --blocks <spec>. */
  blocks?: string;
  /** A one-off run of pages and Methods, no flow file (--steps "Login, Login.do.fillUsername"). */
  steps?: string;
  /** The account a --steps run signs in as first (--as). */
  as?: string;
  /** Keep a --steps run's steps under this name, to play again (--steps @name) or promote to a flow. */
  save?: string;
  /** Run or demo every flow with one of these labels (--label a,b). */
  label?: string;
  /** auto path-find: --blocks <fromCheckpoint> <toCheckpoint>. */
  blocksFromTo?: [string, string];
  cli?: boolean;
  mermaid?: boolean;
  map?: boolean;
  /** demo: faster transitions / shorter auto-next gates. */
  fast?: boolean;
  /** demo: classic wrap-all block chips instead of carousel. */
  fullStepper?: boolean;
  /** demo: force compact mini panel (--mini / WAYGRAPH_MINI=1). */
  miniStepper?: boolean;
  /** demo: floating todo dock side (--todo-left | --todo-right). */
  todoPos?: "left" | "right";
  /** demo: todo-dock UX — full list / no smart behaviors. */
  todoUiFull?: boolean;
  /** demo: todo-dock UX — smart compact/collision/behind (default). */
  todoUiSmart?: boolean;
  /** demo/run: expand fastForwardComposeBlock inners as separate steps. */
  ffExpand?: boolean;
  /** demo/run: dispute mode — expand FF + keep blitz on former FF inners. */
  ffDisabled?: boolean;
  /** Positional args with run flags stripped. */
  positionals: string[];
  /** browser/pilot: merge Block trees from preset names or paths (repeatable). */
  inject?: string[];
  /** browser/pilot: navigate on start (disables blank page). */
  goto?: string;
  /** browser/pilot: force about:blank on start. */
  blank?: boolean;
  /** browser/pilot: headless session (default visible for browser). */
  headlessBrowser?: boolean;
  /** browser/pilot sessions: machine-readable JSON. */
  json?: boolean;
  /** check/typecheck: skip bad-practice warnings. */
  noPractices?: boolean;
  /** check: the run (or `latest`) whose calls to analyse. */
  network?: string;
  /** __auto-serve (the detached session child): its session id. */
  sessionId?: string;
}


/** Which commands document an option in their help (the parser accepts every option for every command that parses run flags). */
export type HelpFor = "demo" | "run" | "session";

/**
 * Every flag the run-style commands take: `parseArgs` reads them from this table, and `usage.ts` prints the demo / run
 * help from it, so the two can't drift. A flag not listed here is an error, not a stray positional.
 */
export const RUN_OPTIONS = {
  "blocks": { type: "string", value: "<flow|file|spec>", help: "Flow export, .flow.ts path or \"a then b\" chain; auto: <From> <To> Checkpoints", for: ["demo", "run"] },
  "data": { type: "string", value: "'{...}'", help: "Mem seed JSON, keys by name (or inline flow({...})); a session also takes it on send / reach", for: ["demo", "run", "session"] },
  "steps": { type: "string", value: "\"Page, Page.do.method(args), …\"", help: "A one-off: a page to open, then Methods of pages, comma separated: no flow file to write", for: ["demo", "run"] },
  "save": { type: "string", value: "<name>", help: "With --steps: keep the steps (in .waygraph/, not the repo) to play again with --steps @<name> or turn into a flow with waygraph scratch promote", for: ["demo", "run"] },
  "as": { type: "string", value: "<account>", help: "With --steps: start signed in as this account (an account of src/accounts/)", for: ["demo", "run"] },
  "label": { type: "string", value: "a,b", help: "Every flow with one of these labels, one after another, each in its own browser (and its own video): no spec needed; a failed flow doesn't stop the rest", for: ["demo", "run"] },
  "mem-stub": { type: "boolean", help: "Fill any requires key --data didn't cover from registerMemStub's registry", for: ["demo", "run"] },
  "no-expect": { type: "boolean", help: "Skip every expectation (expect: [...]): each step's verify only", for: ["demo", "run"] },
  "input": { type: "string", value: "<json|@file>", help: "The flow's input (map({ input })): JSON or @file.json; an array plays the flow once per item", for: ["demo", "run"] },
  "fresh-sessions": { type: "boolean", help: "Sign every account in again: an account with a ttl doesn't use its saved session (and saves the new one)", for: ["demo", "run"] },
  "replay": { type: "string", value: "<runId>", help: "Seed mem with what that run seeded (its run log), to rerun a failure with its data; a per-run value (from unique) is made new", for: ["demo", "run"] },
  "auto-next": { type: "boolean", help: "Auto-advance steps", for: ["demo"] },
  "no-auto-next": { type: "boolean", help: "Wait for Next on every step (the default)", for: ["demo"] },
  "fast": { type: "boolean", help: "Shorter auto-next / Next gates (keeps the smooth cursor)", for: ["demo"] },
  "full": { type: "boolean", help: "Classic wrap-all block chips (default: carousel)", for: ["demo"] },
  "mini": { type: "boolean", help: "Force the compact mini panel (Hide pill + Next)", for: ["demo"] },
  "todo-left": { type: "boolean", help: "Floating checklist dock on the left (also ctx.ui.todos(id, items, { pos }))", for: ["demo"] },
  "todo-right": { type: "boolean", help: "Floating checklist dock on the right", for: ["demo"] },
  "todo-full": { type: "boolean", help: "Full checklist: no compact / collision / behind-ring", for: ["demo"] },
  "todo-smart": { type: "boolean", help: "Compact + collision + behind-ring (the default)", for: ["demo"] },
  "ff-expand": { type: "boolean", help: "Expand fastForwardComposeBlock inners as separate steps", for: ["demo", "run"] },
  "ff-disabled": { type: "boolean", help: "Dispute: expand FF; blitz kept on those inners", for: ["demo", "run"] },
  "auto-play-video": { type: "boolean", help: "Unattended + recorded: --auto-next + --video (+ step); headless", for: ["demo"] },
  "auto-play-video-head": { type: "boolean", help: "Same, but keep the browser visible (--non-headless)", for: ["demo"] },
  "video": { type: "string", value: "[dir]", help: "Record .webm (default ~/Downloads/waygraph-videos/<project>, video.dir, WAYGRAPH_VIDEO_DIR)", for: ["demo", "run"] },
  "no-voice": { type: "boolean", help: "Record without the config's voice-over (demo.voice)", for: ["demo"] },
  "video-viewport": { type: "string", value: "WxH", help: "Recording size (demo 1920x1080, run 1280x720)", for: ["demo", "run"] },
  "split": { type: "string", value: "stage|windows", help: "A flow with panes: side by side on one stage (default), or in windows side by side", for: ["demo", "run"] },
  "compare": { type: "string", value: "as=a,b|device=a,b|config=a,b", help: "Play the flow twice side by side, step by step, and say where the two differ", for: ["demo", "run"] },
  "video-panes": { type: "boolean", help: "A flow with panes: also record each pane, at full frame rate", for: ["demo", "run"] },
  "step": { type: "boolean", help: "Step through with the overlay", for: ["run"] },
  "no-step": { type: "boolean", help: "No step overlay (demo: plain run with narration off)", for: ["demo"] },
  "all-branches": { type: "boolean", help: "Bare Flow ref only: explore every branch() path, cloning the session at each", for: ["run"] },
  "shared-session": { type: "boolean", help: "With --all-branches: one shared session (follows only the live path)", for: ["run"] },
  "non-headless": { type: "boolean", help: "Show the browser", for: ["demo", "run"] },
  "title": { type: "string", value: "<text>", help: "Banner title", for: ["demo", "run"] },
  "base-url": { type: "string", value: "<url>", help: "Base URL (beats WAYGRAPH_BASE_URL and the config)", for: ["demo", "run", "session"] },
  "inject": { type: "string", multiple: true, value: "<preset|path>", help: "Merge an external Block library (repeatable)", for: ["session"] },
  "goto": { type: "string", value: "<url>", help: "Navigate on start (disables the blank page)", for: ["session"] },
  "blank": { type: "boolean", help: "Force about:blank on start (default)", for: ["session"] },
  "headless": { type: "boolean", help: "Headless session (default: visible browser)", for: ["session"] },
  "cli": { type: "boolean", help: "Terminal picker instead of the browser panel", for: ["session"] },
  "json": { type: "boolean", help: "Machine-readable JSON", for: ["session"] },
  "mermaid": { type: "boolean", help: "Print the graph as Mermaid" },
  "map": { type: "boolean", help: "Print the map" },
  "network": { type: "string", value: "RUN|latest", help: "check: what a run's HTTP calls say about its pages (duplicates, N+1, slow, large, failed)" },
  "no-practices": { type: "boolean", help: "check / typecheck: skip bad-practice warnings" },
  "session-id": { type: "string", help: "Internal: the id a detached session child serves (set by browser start)" },
} as const satisfies Record<string, OptionSpec & { for?: readonly HelpFor[] }>;

/** The help lines for one command's options, from {@link RUN_OPTIONS}. */
export function optionHelp(command: HelpFor, indent = 17): string {
  return helpLines(
    Object.fromEntries(Object.entries(RUN_OPTIONS).filter(([, o]) => "for" in o && (o.for as readonly HelpFor[]).includes(command))),
    indent,
  );
}


/**
 * Looks like a Checkpoint tag for auto --blocks From To (PascalCase).
 * Kebab-case Block names must not trigger path-find mode.
 */
function looksLikeCheckpointArg(s: string): boolean {
  if (!s || s.startsWith("-")) return false;
  if (s.includes("then") || s.includes("(") || s.includes("{") || s.includes("/")) return false;
  if (s === "." || s.includes(".")) return false;
  return /^[A-Z][A-Za-z0-9_]*$/.test(s);
}


/** Reads run/demo/auto/session flags with `node:util`'s parseArgs; an unknown flag or a missing value exits with the reason. */
export function parseRunFlags(argv: string[], command: string): RunFlags {
  if (argv.includes("--help") || argv.includes("-h")) {
    const forHelp: HelpFor | undefined = command === "demo" || command === "run" ? command : ["browser", "pilot", "auto"].includes(command) ? "session" : undefined;
    console.log(`waygraph ${command} flags:\n${forHelp ? optionHelp(forHelp, 2) : helpLines(RUN_OPTIONS)}\n\nwaygraph --help lists every command.`);
    process.exit(0);
  }
  // `--video` takes an optional folder: bare (end of args, or another flag next) means the default folder.
  const args = argv.map((a, i) => (a === "--video" && (argv[i + 1] === undefined || argv[i + 1]!.startsWith("-")) ? "--video=" : a));
  const parsed = parseCommand(command, RUN_OPTIONS, args);
  const v = parsed.values;
  const positionals = [...parsed.positionals];
  const out: RunFlags = { positionals };
  // `--blocks <From> <To>`: two Checkpoints in a row are a path to find, not a spec and a project path.
  const blocksToken = parsed.tokens.find((t) => t.kind === "option" && t.name === "blocks" && !t.inlineValue);
  const after = blocksToken && parsed.tokens.find((t) => t.kind === "positional" && t.index === blocksToken.index + 2);
  if (v.blocks !== undefined && after?.kind === "positional" && looksLikeCheckpointArg(v.blocks) && looksLikeCheckpointArg(after.value)) {
    out.blocksFromTo = [v.blocks, after.value];
    positionals.splice(positionals.indexOf(after.value), 1);
  } else if (v.blocks !== undefined) out.blocks = v.blocks;
  if (v.label !== undefined) out.label = v.label;
  if (v.step) out.step = true;
  if (v["no-step"]) out.step = false;
  if (v["auto-next"]) out.autoplay = true;
  if (v["no-auto-next"]) out.autoplay = false;
  if (v["auto-play-video"] || v["auto-play-video-head"]) out.autoPlayVideo = true;
  if (v["non-headless"] || v["auto-play-video-head"]) out.nonHeadless = true;
  if (v.fast) out.fast = true;
  if (v.full) out.fullStepper = true;
  if (v.mini) out.miniStepper = true;
  if (v["todo-left"]) out.todoPos = "left";
  if (v["todo-right"]) out.todoPos = "right";
  if (v["todo-full"]) out.todoUiFull = true;
  if (v["todo-smart"]) out.todoUiSmart = true;
  if (v["ff-expand"] || v["ff-disabled"]) out.ffExpand = true;
  if (v["ff-disabled"]) out.ffDisabled = true;
  if (v.headless) out.headlessBrowser = true;
  if (v.json) out.json = true;
  if (v["no-practices"]) out.noPractices = true;
  if (v.network !== undefined) out.network = v.network;
  if (v["session-id"] !== undefined) out.sessionId = v["session-id"];
  if (v.blank) out.blank = true;
  if (v.goto !== undefined) out.goto = v.goto;
  if (v.inject !== undefined) out.inject = [...v.inject];
  if (v.cli) out.cli = true;
  if (v.mermaid) out.mermaid = true;
  if (v.map) out.map = true;
  if (v["base-url"] !== undefined) out.baseUrl = v["base-url"];
  if (v.title !== undefined) out.title = v.title;
  if (v.data !== undefined) out.data = v.data;
  if (v["mem-stub"]) out.memStub = true;
  if (v["no-expect"]) out.noExpect = true;
  if (v.replay !== undefined) out.replay = v.replay;
  if (v["fresh-sessions"]) out.freshSessions = true;
  if (v.input !== undefined) out.input = v.input;
  if (v["all-branches"]) out.allBranches = true;
  if (v["shared-session"]) out.sharedSession = true;
  if (v.video !== undefined) out.video = v.video;
  if (v["video-viewport"] !== undefined) out.videoViewport = v["video-viewport"];
  if (v.split !== undefined) out.split = v.split;
  if (v["video-panes"]) out.videoPanes = true;
  if (v.compare !== undefined) out.compare = v.compare;
  if (v.steps !== undefined) out.steps = v.steps;
  if (v.as !== undefined) out.as = v.as;
  if (v.save !== undefined) out.save = v.save;
  if (v["no-voice"]) out.noVoice = true;
  return out;
}




/** Writes flag values into process.env so the chain child inherits them. Flags beat prior env. */
export function applyRunFlags(flags: RunFlags, opts?: { allowAutoPlayVideo?: boolean; allowDemoUi?: boolean }): void {
  if (flags.autoPlayVideo) {
    if (!opts?.allowAutoPlayVideo) {
      console.error("waygraph: --auto-play-video is a demo-only flag (QA watch + record)");
      process.exit(1);
    }
    if (flags.autoplay === undefined) flags.autoplay = true;
    if (flags.video === undefined) flags.video = "";
    // Overlay narration (captions/rings/slides) needs step mode to run, but
    // --auto-play-video is unattended-and-recorded by design - no human
    // has to watch a live window for Playwright's own recordVideo to
    // capture the right thing. Headless by default; --non-headless (or the
    // --auto-play-video-head alias, parsed above) opts back into a
    // visible browser for someone who wants to watch it live too.
    setEnv("WAYGRAPH_STEP", "1");
    if (!flags.nonHeadless && envString("WAYGRAPH_HEADED") === undefined) {
      setEnv("WAYGRAPH_HEADED", "0");
    }
  }
  if (
    (flags.fast || flags.fullStepper || flags.miniStepper || flags.todoPos || flags.todoUiFull || flags.todoUiSmart) &&
    !opts?.allowDemoUi
  ) {
    console.error(
      "waygraph: --fast / --full / --mini / --todo-left|--todo-right / --todo-full|--todo-smart are demo-only flags",
    );
    process.exit(1);
  }
  if (flags.step === true) {
    setEnv("WAYGRAPH_STEP", "1");
    setEnv("WAYGRAPH_HEADED", "1");
  } else if (flags.step === false) {
    setEnv("WAYGRAPH_STEP", "0");
  }
  if (flags.autoplay === true) {
    setEnv("WAYGRAPH_AUTOPLAY", "1");
  } else if (flags.autoplay === false) {
    setEnv("WAYGRAPH_AUTOPLAY", "0");
  }
  if (flags.nonHeadless) {
    setEnv("WAYGRAPH_HEADED", "1");
  }
  // Any --video on demo/run: headless unless --non-headless already won.
  if (flags.video !== undefined && !flags.nonHeadless && envString("WAYGRAPH_HEADED") === undefined) {
    setEnv("WAYGRAPH_HEADED", "0");
  }
  if (flags.baseUrl !== undefined) {
    setEnv("WAYGRAPH_BASE_URL", flags.baseUrl);
    setEnv("WAYGRAPH_BASE_URL_FORCED", "1");
  }
  if (flags.title !== undefined) {
    setEnv("WAYGRAPH_TITLE", flags.title);
  }
  if (flags.video !== undefined) {
    setEnv("WAYGRAPH_VIDEO", flags.video || "1");
  }
  if (flags.videoViewport !== undefined) {
    if (!parseViewport(flags.videoViewport)) {
      console.error('waygraph: --video-viewport must look like "1920x1080"');
      process.exit(1);
    }
    setEnv("WAYGRAPH_VIDEO_VIEWPORT", flags.videoViewport);
  }
  if (flags.split !== undefined) {
    if (flags.split !== "stage" && flags.split !== "windows") {
      console.error('waygraph: --split is "stage" or "windows"');
      process.exit(1);
    }
    setEnv("WAYGRAPH_SPLIT", flags.split);
  }
  if (flags.as !== undefined) setEnv("WAYGRAPH_AS", flags.as);
  if (flags.videoPanes) setEnv("WAYGRAPH_VIDEO_PANES", "1");
  if (flags.compare !== undefined) {
    if (!/^(as|device|config)=[^,]+,[^,]+$/.test(flags.compare)) {
      console.error('waygraph: --compare is as=<account>,<account>, device=<device>,<device> or config=<config>,<config>');
      process.exit(1);
    }
    setEnv("WAYGRAPH_COMPARE", flags.compare);
  }
  if (flags.data !== undefined) {
    setEnv("WAYGRAPH_DATA", flags.data);
  }
  if (flags.memStub) {
    setEnv("WAYGRAPH_MEM_STUB", "1");
  }
  if (flags.noExpect) {
    setEnv("WAYGRAPH_NO_EXPECT", "1");
  }
  if (flags.replay !== undefined) {
    setEnv("WAYGRAPH_REPLAY", flags.replay);
  }
  if (flags.noVoice) {
    setEnv("WAYGRAPH_VOICE", "0");
  }
  if (flags.freshSessions) {
    setEnv("WAYGRAPH_FRESH_SESSIONS", "1");
  }
  if (flags.input !== undefined) {
    setEnv("WAYGRAPH_INPUT", flags.input);
  }
  if (flags.allBranches) {
    setEnv("WAYGRAPH_ALL_BRANCHES", "1");
  }
  if (flags.sharedSession) {
    setEnv("WAYGRAPH_SHARED_SESSION", "1");
  }
  if (flags.fast) {
    setEnv("WAYGRAPH_DEMO_FAST", "1");
  }
  if (flags.fullStepper) {
    setEnv("WAYGRAPH_STEPPER", "full");
  }
  if (flags.miniStepper) {
    setEnv("WAYGRAPH_MINI", "1");
  }
  if (flags.todoPos === "left" || flags.todoPos === "right") {
    setEnv("WAYGRAPH_TODO_POS", flags.todoPos);
  }
  if (flags.todoUiFull) {
    setEnv("WAYGRAPH_TODO_UI", "full");
  } else if (flags.todoUiSmart) {
    setEnv("WAYGRAPH_TODO_UI", "smart");
  }
  if (flags.ffExpand) {
    setEnv("WAYGRAPH_FF_EXPAND", "1");
  }
  if (flags.ffDisabled) {
    setEnv("WAYGRAPH_FF_DISABLED", "1");
    setEnv("WAYGRAPH_FF_EXPAND", "1");
  }
}



/**
 * Friendly demo defaults: STEP on; headed only for live watch (no --video).
 * --video / --auto-play-video => headless unless --non-headless.
 * Call after applyRunFlags so explicit flags already won.
 */
export async function applyDemoDefaults(projectDir: string): Promise<void> {
  // Config first: its defaults (headed, autoNext, pace...) must land before the demo defaults below fill the same variables.
  await loadWaygraphConfig(projectDir);
  if (envString("WAYGRAPH_STEP") === undefined) setEnv("WAYGRAPH_STEP", "1");
  if (envFlag("WAYGRAPH_STEP") && envString("WAYGRAPH_HEADED") === undefined) {
    // Recording locks headless - a live window fights fixed video viewport /
    // device shell centering. Watch live only with --non-headless.
    setEnv("WAYGRAPH_HEADED", envString("WAYGRAPH_VIDEO") ? "0" : "1");
  }
  // Manual Next by default. --auto-next / --auto-play-video flip this.
  if (envString("WAYGRAPH_AUTOPLAY") === undefined) {
    if (envString("WAYGRAPH_VIDEO") && envString("WAYGRAPH_STEP") === "0") {
      setEnv("WAYGRAPH_AUTOPLAY", "1");
    } else {
      setEnv("WAYGRAPH_AUTOPLAY", "0");
    }
  }
  await useProjectBaseUrl(projectDir);
}


export function resolveProjectDir(flags: RunFlags, fallbackIndex = 0): string {
  const cand = flags.positionals[fallbackIndex] ?? process.cwd();
  return resolve(cand);
}




/** `shop.flow.ts` / `src/flows/cart-bulk.flow.ts` / absolute path — not a Checkpoint or export id. */
export function looksLikeFlowFileRef(ref: string): boolean {
  // A segment's name, already split from the spec and its payload: a path may hold a (group) folder.
  if (!ref || /\s/.test(ref)) return false;
  return /\.flow\.ts$/i.test(ref) || (/\.ts$/i.test(ref) && (ref.includes("/") || ref.includes("\\")));
}


function flowExportNameFromBasename(filePath: string): string {
  const base = basename(filePath).replace(/\.flow\.ts$/i, "").replace(/\.ts$/i, "");
  const camel = base.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
  return /Flow$/i.test(camel) ? camel : `${camel}Flow`;
}


/**
 * Map a `.flow.ts` path (relative to project or absolute) to its Flow export
 * name so the chain runner can `findFlow(exportName)`. Prefers
 * `shop.flow.ts` → `shopFlow`. Reads source only (no import) so the outer CLI
 * does not dual-load `@playwright/test` against the project tree.
 */
async function resolveFlowFileToExport(projectDir: string, fileArg: string): Promise<string> {
  let abs = resolve(projectDir, fileArg);
  if (!existsSync(abs)) {
    const want = basename(fileArg);
    const hits = walkDir(projectDir, /\.ts$/).filter((f) => basename(f) === want);
    if (hits.length === 1) abs = hits[0]!;
    else if (hits.length === 0) {
      throw new Error(`waygraph: no flow file "${fileArg}" under ${projectDir}`);
    } else {
      throw new Error(
        `waygraph: "${fileArg}" matches ${hits.length} files - use a path from \`waygraph list\``,
      );
    }
  }
  const expected = flowExportNameFromBasename(abs);
  const exported = exportedNames(parseSource(abs));
  if (exported.includes(expected)) return expected;
  const unique = [...new Set(exported.filter((n) => n.endsWith("Flow")))];
  if (unique.length === 1) return unique[0]!;
  if (unique.includes(expected)) return expected;
  if (unique.length === 0) {
    throw new Error(
      `waygraph: ${relative(projectDir, abs)} has no exported *Flow (expected ${expected})`,
    );
  }
  throw new Error(
    `waygraph: ${relative(projectDir, abs)} exports ${unique.join(", ")} - pass the export name or rename to ${expected}`,
  );
}


/**
 * Expand `.flow.ts` path segments in a run/demo spec to export names.
 * `src/flows/shop.flow.ts` → `shopFlow`; leaves `loginFlow then nav-cart` alone.
 */
export async function expandSpecFlowFiles(projectDir: string, spec: string): Promise<string> {
  const out: string[] = [];
  for (const { ref, payload } of chainSegments(spec)) {
    const name = looksLikeFlowFileRef(ref) ? await resolveFlowFileToExport(projectDir, ref) : ref;
    out.push(payload === undefined ? name : `${name}(${payload})`);
  }
  return out.join(" then ");
}
