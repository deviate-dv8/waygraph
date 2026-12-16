// The command line: one entry per command (its group, its summary, its flags, what runs), and Commander to own the rest: `waygraph --help`,
// `waygraph <command> --help`, "did you mean", the version. A command's own code still reads its arguments (each command's option table,
// parsed strictly), so Commander only routes and explains: the flags it lists for a command are the tables the command parses with.
import { Command, Option } from "commander";
import { RUN_OPTIONS, type HelpFor } from "./flags.js";
import { packageRoot } from "./util.js";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** A command: how it is listed and what it runs (`args[0]` is the name it was called by, then the rest of the line). */
interface CommandDef {
  name: string;
  aliases?: readonly string[];
  group: "Play" | "Explore" | "Know the project" | "Write" | "See";
  summary: string;
  /** How its arguments read in the help: `[project] [--out <file>]`. */
  usage?: string;
  /** More, shown after the options in `waygraph <command> --help`. */
  details?: string;
  /** The flag table it is listed with (`run`, `demo`, or the live-session flags). */
  flags?: HelpFor;
  hidden?: boolean;
  run: (args: string[]) => Promise<void>;
}

const session = (name: "graph" | "auto" | "browser" | "pilot") => async (args: string[]): Promise<void> => (await import("./commands/session.js")).sessionCase(args, name);

const SESSION = `A live session is a browser and the project's graph, kept running. Drive it by id (waygraph browser sessions lists them):
  start | sessions | attach <id> | stop <id|--all>
  send <id> "<pick>"      one pick: a 1-based menu index, a Block name (exact; an ambiguous one refuses), or q
  status <id>             the state, no side effects      reach <id> <Checkpoint>   path-find there and run the whole route
  read <id> [path]        what the page shows, as JSON, from the pages' reads
  dom <id> [--mode aria|full] [--selector s] [--depth N]   the live structure        trace | console | storage <id>
  click <id> <sel> | type <id> <sel> <text> | press <id> <sel> <key> | goto <id> <url> | upload <id> <sel> <file> | reload <id> | resync <id>
  highlight <id> '<json>' | '<selector>|<label>[|<tone>]; …'   paint rings on the live page
  watch <id>              a live feed, one JSON line each
  --data '{...}' sets mem keys first; --timeout <ms> overrides the 15 s wait for one call. The skills (waygraph --skill) teach the whole protocol.`;

export const COMMANDS: readonly CommandDef[] = [
  { name: "run", group: "Play", summary: "Play a flow, headless, pass or fail", usage: "[flow|file|\"a then b\"] [project]", flags: "run", details: "The flow is an export (cartFlow), a .flow.ts path, a chain (\"loginFlow then add-item\"), or --steps for a one-off with no flow file. --label plays every flow with a label, one after another.", run: async (args) => (await import("./commands/run.js")).runCase(args) },
  { name: "demo", group: "Play", summary: "Watch a flow step by step, with the overlay", usage: "[flow|file|\"a then b\"] [project]", flags: "demo", details: "Opens a browser with the step panel around each step. --video records it (with the config's voice-over); --auto-play-video does both unattended.", run: async (args) => (await import("./commands/run.js")).demoCase(args) },
  { name: "test", group: "Play", summary: "Play every flow as a test, in parallel", usage: "[--label a,b] [--include a] [--exclude b] [--all] [--plan] [playwright args…]", details: "Flows are the tests (--specs plays Playwright spec files instead). --label auth[,smoke] plays labelled flows; --all adds what a label with regression: false leaves out; --include / --exclude pick for one run; --plan prints the lanes and what each flow needs without playing anything.\nAny other argument goes to Playwright: -g, -j, --retries, --headed, a spec path.\n  test ui | --ui      Playwright UI mode        test report [dir]   the last HTML report        test show-trace <trace.zip>", run: async (args) => (await import("./commands/test.js")).testCase(args) },
  { name: "try", group: "Play", summary: "Try waygraph on Sauce Demo in a temporary folder", usage: "[demo|auto|auto:cli]", details: "  try demo       a checkout, step by step\n  try auto       the explore panel in a headed browser (default for auto)\n  try auto:cli   the terminal menu instead", run: async (args) => (await import("./commands/try.js")).tryCase(args) },
  { name: "auto", group: "Explore", summary: "Explore the project's graph: a picker, a path, or a session", usage: "[project|.flow.ts] [--cli] [--blocks <From> <To>]", flags: "session", details: SESSION, run: session("auto") },
  { name: "browser", group: "Explore", summary: "A persistent browser session you can drive by id", usage: "<start|sessions|attach|stop|send|…>", flags: "session", details: SESSION, run: session("browser") },
  { name: "pilot", group: "Explore", summary: "An agent's session: browser, whole-project graph and a first snapshot in one call", usage: "<start|sessions|attach|send|status|…>", flags: "session", details: "pilot start does not plan or act: it bootstraps. Same session control as browser and auto.\n\n" + SESSION, run: session("pilot") },
  { name: "graph", group: "Explore", summary: "The project's graph: nodes, edges, orphans", usage: "[project] [--mermaid] [--map]", flags: "session", run: session("graph") },
  { name: "traverse", group: "Explore", summary: "Crawl the graph, optionally on parallel clones", usage: "[project] [--blocks <glob|/re/>] [--parallel N] [--session clone|inherit] [--from <Checkpoint>] [--max-steps N] [--max-visits N]", run: async (args) => (await import("./commands/traverse.js")).traverseCase(args) },
  { name: "info", group: "Know the project", summary: "What waygraph sees: config, base URL, counts, labels", usage: "[project] [--verbose] [--json]", run: async (args) => (await import("./commands/info.js")).infoCase(args) },
  { name: "context", group: "Know the project", summary: "The project in one page: pages and their moves, accounts, labels, flows", usage: "[project]", details: "Read it before writing a step: a one-off is `waygraph run --steps \"Page, Page.do.move\"`, and a flow that exists is not written again.", run: async (args) => (await import("./commands/context.js")).contextCase(args) },
  { name: "list", group: "Know the project", summary: "Every flow: file, export, labels", usage: "[project] [--label a]", run: async (args) => (await import("./commands/list.js")).listCase(args) },
  { name: "nav", group: "Know the project", summary: "Every Nav Block and where it goes", usage: "[project]", run: async (args) => (await import("./commands/list.js")).navCase(args) },
  { name: "check", group: "Know the project", summary: "Orphans, nav escapes, inline selectors, bad practices, duplicate flows", usage: "[project] [--no-practices] [--network <run|latest>]", run: async (args) => (await import("./commands/check.js")).checkCase(args) },
  { name: "typecheck", group: "Know the project", summary: "tsc --noEmit plus the same warnings", usage: "[project] [--no-practices]", run: async (args) => (await import("./commands/check.js")).typecheckCase(args) },
  { name: "validate", group: "Know the project", summary: "Every .flow.ts loads", usage: "[project]", run: async (args) => (await import("./commands/check.js")).validateCase(args) },
  { name: "map", group: "Know the project", summary: "Every static Nav/Page url matches its src/map/ folder (exit 1 on a violation)", usage: "[project] | pack <group> [project] [--out <dir>] [--name <pkg>] [--version <x.y.z>]", details: "map pack turns a src/map/ group that owns its _keys.ts into a package (.waygraph/packages/<group>); installed elsewhere, its Blocks join the scan.", run: async (args) => (await import("./commands/map.js")).mapCase(args) },
  { name: "manifest", group: "Know the project", summary: "Every Block, flow and Checkpoint as JSON (what Studio and map packages read)", usage: "[project] [--out <file>]", run: async (args) => (await import("./commands/manifest.js")).manifestCase(args) },
  { name: "init", group: "Write", summary: "A new project from the scaffold", usage: "<name>", run: async (args) => (await import("./commands/init.js")).initCase(args) },
  { name: "gen", aliases: ["generate"], group: "Write", summary: "Files from the convention: a page, a Method, a flow, mem keys, an account", usage: "<page|method|flow|keys|account> <name> [--read a,b] [--do a,b] [--shell] [--inline] [--dry]", details: "Never overwrites. waygraph gen page requests/[id] --do fillName,save", run: async (args) => (await import("./commands/gen.js")).genCase(args) },
  { name: "scratch", group: "Write", summary: "The one-offs saved with run --steps … --save, and promoting one to a flow", usage: "list | promote <name> --title … --description … [--label a,b] [--to dir]", run: async (args) => (await import("./commands/scratch.js")).scratchCase(args) },
  { name: "upgrade", group: "Write", summary: "Compare the project with the scaffold, and run codemods", usage: "[project] [paths…] [--apply] [--overwrite] [--diff] [--skills] [--codemod <name>]", details: "A dry run unless --apply; only the paths you name are copied, differing files only with --overwrite. --skills refreshes .agents/skills.\nCodemods: checkpoints, keys, flows, lands, ff, chain, pages, expect, effect (the Deprecated and removed page says which release needs which).", run: async (args) => (await import("./commands/upgrade.js")).upgradeCase(args) },
  { name: "install", group: "Write", summary: "Set up what the project's config needs on this machine", usage: "[project] [--update] [--with-deps]", details: "The project's browsers, extensions and the demo's voice, and what they read in .env. It names what it can't install (ffmpeg) and does only what is missing.", run: async (args) => (await import("./commands/install.js")).installCase(args) },
  { name: "agent-dive", aliases: ["init-agents"], group: "Write", summary: "Write coding-agent definitions (author, planner, healer) and skills", usage: "[--loop claude|opencode|cursor|vscode] [--prompts]", run: async (args) => (await import("./commands/agent-dive.js")).agentDiveCase(args) },
  { name: "studio", group: "See", summary: "Waygraph Studio in the browser: map, flows, runs", usage: "[project] [--port N]", details: "http://localhost:9294. The project is the folder given, or the one the current folder is in.", run: async (args) => (await import("./commands/studio.js")).studioCase(args) },
  // The detached session server's own entry point, started by `browser start`: not for a person.
  { name: "__auto-serve", group: "Explore", summary: "", hidden: true, run: async (args) => (await import("./commands/session.js")).autoServeCase(args) },
  // A name that moved says where.
  { name: "ui", group: "See", summary: "", hidden: true, run: async () => { console.error("waygraph: `ui` is `waygraph studio` now"); process.exitCode = 1; } },
];


/** The Commander program: it lists and routes; each command reads its own arguments. */
export function buildProgram(version: string, handle: (def: CommandDef) => Promise<void>): Command {
  const program = new Command("waygraph")
    .description("waygraph: an opinionated Playwright. Blocks move between Checkpoints, a flow chains them, and the engine plays it.")
    .version(version, "-V, --version")
    .helpOption("-h, --help")
    .showSuggestionAfterError()
    .showHelpAfterError("(waygraph --help lists the commands)")
    .enablePositionalOptions();
  program.configureHelp({ sortSubcommands: false, subcommandTerm: (cmd) => `${cmd.name()}${cmd.aliases().length ? `|${cmd.aliases().join("|")}` : ""}` });
  for (const def of COMMANDS) {
    const cmd = program
      .command(def.name, { hidden: def.hidden === true })
      .helpGroup(`${def.group}:`)
      .summary(def.summary)
      .description([def.summary, def.details].filter(Boolean).join("\n\n"))
      .argument("[args...]")
      .allowUnknownOption()
      .allowExcessArguments()
      .helpOption("-h, --help");
    if (def.usage) cmd.usage(def.usage);
    for (const alias of def.aliases ?? []) cmd.alias(alias);
    if (def.flags) {
      for (const [name, o] of Object.entries(RUN_OPTIONS)) {
        if (!("for" in o) || !(o.for as readonly HelpFor[]).includes(def.flags)) continue;
        const value = "value" in o && o.value ? ` ${/^[<['"]/.test(o.value) ? o.value : `<${o.value}>`}` : "";
        const option = new Option(`--${name}${value}`, o.help);
        if ("multiple" in o && o.multiple) option.argParser((v: string, prev: string[] | undefined) => [...(prev ?? []), v]);
        cmd.addOption(option);
      }
    }
    cmd.action(() => handle(def));
  }
  program.addHelpText(
    "after",
    `
Skills (print the packaged skill markdown, for agents):
  waygraph --skill            list them
  waygraph --skill-pilot      drive an existing project        waygraph --skill-pilot-blind   cold start, author Blocks as you go
  waygraph --skill-convention how a project is written

Anywhere: --config <name|file> uses config/waygraph.<name>.config.ts; --env <mode> loads .env.<mode>. Flags beat WAYGRAPH_* variables.
The project is the folder given, or the current one.
Examples:
  waygraph run src/flows/shop.flow.ts --data '{...}'      waygraph run --steps "Inventory, Inventory.do.addToCart" --as standard-user
  waygraph demo cartFlow --auto-next --fast               waygraph test --label auth --plan
  waygraph run "loginFlow then add-all-to-cart" --video   waygraph context`,
  );
  return program;
}

/** The package's version, for `waygraph --version`. */
export function packageVersion(): string {
  return (JSON.parse(readFileSync(join(packageRoot(), "package.json"), "utf8")) as { version: string }).version;
}

