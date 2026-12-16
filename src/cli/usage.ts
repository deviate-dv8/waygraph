// The `browser` usage text and its sessions list (`waygraph --help` is built from program.ts).
import type { SessionMeta } from "../live/auto-session/files.js";

export function printBrowserUsage(): void {
  console.log(`waygraph browser — persistent Playwright sessions (headful by default)

  waygraph browser start [--inject preset|path] [--goto <url>] [--blank] [--headless] [--cli] [project]
                           Open a new session (about:blank by default)
  waygraph browser sessions [--json] [project]
                           List live sessions for a project
  waygraph browser stop <sessionId|--all> [project]
  waygraph browser attach <sessionId>       Terminal picker on a live session

  waygraph browser status <sessionId>       Current menu (no side effects)
  waygraph browser send <sessionId> "<pick>"
  waygraph browser reach <sessionId> <Checkpoint>
  waygraph browser dom|trace|console|storage|highlight <sessionId> …
  waygraph browser click|type|press|goto|upload|reload|resync <sessionId> …

  auto send|status|… and pilot send|status|… use the same session ids.`);
}


export function printBrowserSessionsList(sessions: SessionMeta[], projectDir: string): void {
  if (sessions.length === 0) {
    console.log(`No live browser sessions for ${projectDir}.`);
    console.log("  waygraph browser start");
    return;
  }
  console.log(`Live browser sessions (${projectDir}):`);
  for (const s of sessions) {
    const mode = s.headless ? "headless" : "headful";
    console.log(`  ${s.sessionId}  ${mode}  pid ${s.pid}`);
    console.log(`    waygraph browser attach ${s.sessionId}`);
    console.log(`    waygraph browser stop ${s.sessionId}`);
  }
}
