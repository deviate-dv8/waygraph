#!/usr/bin/env node

/**
 * waygraph CLI -- tooling around this same package's engine.
 *
 * Primary verbs (less is more):
 *   auto   Explore picker; `.flow.ts` / `--blocks From To` = run that path
 *   demo   Watch (step overlay); `--blocks` `--data` `--auto-next` `--fast` `--full` `--mini` `--ff-expand` `--ff-disabled`
 *   run    Execute; `--blocks` `--data` `--non-headless` `--video`
 *   test   Runs the project's own @playwright/test suite; `test ui` / `--ui` = UI Mode
 *
 * Also: list / nav / validate / check / graph / init / agent-dive / traverse / try
 * Skills: --skill / --skill-pilot / --skill-pilot-blind / --skill-convention
 *
 * "project" defaults to cwd. Flags beat WAYGRAPH_* env.
 */

import { messageOf } from "../engine/errors.js";
import { SKILL_FLAG_MAP, printSkillIndex, readSkillMarkdown } from "./commands/agent-dive-scaffold.js";
import type { SkillFlag } from "./commands/agent-dive-scaffold.js";
import { takeEnvFlag } from "../runtime/env-file.js";
import { takeConfigFlag } from "../runtime/waygraph-config.js";
import { buildProgram, packageVersion } from "./program.js";
import { setEnv } from "../engine/env.js";

// Each command is imported when it runs, not up front: some load Playwright, and a CLI that has loaded it can't then
// load a project's config whose own install brings a second copy (Playwright refuses two) - `waygraph try` does that.
// program.ts lists the commands and Commander routes to one; the command reads its own arguments.

const args = takeConfigFlag(takeEnvFlag(process.argv.slice(2)));
const command = args[0];
if (command) setEnv("WAYGRAPH_COMMAND", command);
async function main(): Promise<void> {
  const program = buildProgram(packageVersion(), (def) => def.run([command ?? def.name, ...args.slice(1)]));
  if (!command) {
    program.outputHelp();
    process.exit(0);
  }
  if (command === "--skill") {
    printSkillIndex();
    process.exit(0);
  }
  if (command in SKILL_FLAG_MAP) {
    process.stdout.write(readSkillMarkdown(SKILL_FLAG_MAP[command as SkillFlag]));
    process.exit(0);
  }
  await program.parseAsync(args, { from: "user" });
}

main().catch((err: unknown) => {
  console.error(messageOf(err));
  process.exitCode = 1;
});
