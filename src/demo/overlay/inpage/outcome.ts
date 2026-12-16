// In-page installer (page.evaluate target) - must stay self-contained, no module-scope closure.
// A step's outcome card, after it: what the scenario expected (ticked in turn) and what the page now shows that changed.
// In the bottom-centre slot, above the step panel, so it shows whether the panel is open or not.
import type { IconName } from "../ui/icons.js";
import type { CallView } from "./call-modal.js";

/** What the card shows: the step's expectations (pending until ticked) and the read values that changed. */
export interface OutcomeCard {
  expects: { text: string; ok: boolean; saw?: string }[];
  changes: { key: string; from: string; to: string }[];
  /** Changes left out to keep the card short. */
  moreChanges: number;
  /** What a layout handled while the step ran (a cookie banner closed). */
  interrupts?: string[];
  /** The HTTP calls the step made (the app's own); a row opens the call modal. */
  calls?: CallView[];
  /** Calls to other origins, left out. */
  callsLeftOut?: number;
}

export function showOutcome(card: OutcomeCard) {
  const section = (icon: IconName, title: string, ...rows: WgChild[]) =>
    __wgEl(
      "section",
      { class: "wg-outcome-section" },
      __wgEl("div", { class: "flex items-center gap-1.5 text-xs font-semibold text-label-2 mb-1" }, __wgIcon(icon), title),
      ...rows,
    );
  /** The calls a step made: a list that scrolls inside the card, and (past a few) a filter by text, with a "failed" toggle. */
  const callsSection = () => {
    const all = card.calls ?? [];
    const rows = all.map((c) => {
      const row = __wgEl(
        "li",
        { class: "wg-call-row flex cursor-pointer items-baseline gap-2 rounded-control px-1 py-0.5 text-xs hover:bg-fill", attrs: { title: "Open the request and the response" } },
        __wgEl("span", { class: "w-11 flex-none font-mono text-2xs font-semibold " + (c.method === "GET" ? "text-blue" : c.method === "DELETE" ? "text-red" : c.method === "POST" ? "text-green" : "text-orange") }, c.method),
        __wgEl("span", { class: "min-w-0 flex-1 truncate font-mono" }, c.name.indexOf(c.method + " ") === 0 ? c.name.slice(c.method.length + 1) : c.name),
        __wgEl("span", { class: "flex-none font-semibold " + (c.failed ? "text-red" : "text-green") }, c.words),
        __wgEl("span", { class: "flex-none text-2xs tabular-nums text-label-3" }, c.ms + " ms"),
      );
      row.addEventListener("click", () => window.__wgOpenCall?.(c));
      return { row, call: c, text: (c.method + " " + c.name + " " + c.url + " " + c.words + " " + c.status).toLowerCase() };
    });
    const count = __wgEl("span", { class: "ml-auto text-2xs text-label-3 tabular-nums" });
    let onlyFailed = false;
    let needle = "";
    const apply = () => {
      let shown = 0;
      for (const r of rows) {
        const show = (!onlyFailed || r.call.failed) && (!needle || needle.split(/\s+/).every((w) => r.text.indexOf(w) >= 0));
        r.row.style.display = show ? "" : "none";
        if (show) shown += 1;
      }
      count.textContent = shown + " of " + all.length;
    };
    // A few calls need no filter; a page that makes dozens does.
    const filter =
      all.length > 4
        ? (() => {
            const input = __wgEl("input", { class: "field h-5 min-w-0 flex-1 px-1 text-2xs", attrs: { type: "text", placeholder: "Filter calls: method, path, status", "aria-label": "Filter calls" } }) as HTMLInputElement;
            input.addEventListener("keydown", (ev) => ev.stopPropagation());
            input.addEventListener("input", () => {
              needle = input.value.trim().toLowerCase();
              apply();
            });
            const failed = __wgEl("button", { class: "capsule material h-5 px-2 text-2xs font-semibold cursor-pointer", attrs: { type: "button", title: "Only the calls that failed" } }, "failed");
            failed.addEventListener("click", () => {
              onlyFailed = !onlyFailed;
              failed.classList.toggle("bg-fill", onlyFailed);
              apply();
            });
            return __wgEl("div", { class: "mb-1 flex items-center gap-1" }, input, failed, count);
          })()
        : null;
    apply();
    // Like the todos: a header that folds the list. A few calls start open, many start folded (the choice sticks for the next steps).
    const failedCount = all.filter((c) => c.failed).length;
    const preferred = (window as unknown as { __wgCallsOpen?: boolean }).__wgCallsOpen;
    const open = preferred ?? all.length <= 3;
    const body = __wgEl(
      "div",
      { class: "wg-calls-body flex min-h-0 flex-1 flex-col" },
      filter,
      __wgEl("ul", { class: "wg-calls-list flex flex-col gap-0.5" }, rows.map((r) => r.row)),
      card.callsLeftOut ? __wgEl("div", { class: "text-2xs text-label-2 mt-0.5" }, card.callsLeftOut + " to other sites left out") : null,
    );
    const chevron = __wgEl("span", { class: "flex-none" }, __wgIcon(open ? "chevronUp" : "chevronDown"));
    const head = __wgEl(
      "button",
      { class: "wg-calls-head button-plain flex w-full items-center gap-1.5 text-xs font-semibold text-label-2", attrs: { type: "button", title: "Click to expand / collapse" } },
      __wgIcon("network"),
      "API calls",
      __wgEl("span", { class: "capsule h-[16px] px-1.5 bg-fill text-2xs tabular-nums" }, String(all.length)),
      failedCount ? __wgEl("span", { class: "capsule h-[16px] px-1.5 text-2xs font-semibold text-red" }, failedCount + " failed") : null,
      __wgEl("span", { class: "flex-1" }),
      chevron,
    );
    const el = __wgEl("section", { class: "wg-outcome-section", data: { open: open ? "1" : "0" } }, head, body);
    head.addEventListener("click", () => {
      const next = el.dataset.open !== "1";
      el.dataset.open = next ? "1" : "0";
      el.closest<HTMLElement>("#wg-outcome")?.setAttribute("data-calls-open", next ? "1" : "0");
      (window as unknown as { __wgCallsOpen?: boolean }).__wgCallsOpen = next;
      __wgSet(chevron, __wgIcon(next ? "chevronUp" : "chevronDown"));
    });
    return el;
  };
  const expects = card.expects.length
    ? section(
        "checklist",
        "Expected",
        __wgEl(
          "ul",
          { class: "flex flex-col gap-1" },
          card.expects.map((e, i) =>
            __wgEl(
              "li",
              { class: "wg-outcome-row flex items-start gap-1.5 text-sm", data: { state: "pending", ok: e.ok ? "1" : "0", index: i } },
              __wgEl("span", { class: "wg-outcome-mark shrink-0" }, __wgIcon("pending", "text-label-3")),
              __wgEl(
                "span",
                { class: "min-w-0" },
                e.text,
                e.ok || !e.saw ? null : __wgEl("span", { class: "wg-outcome-saw block text-xs text-red" }, "saw " + e.saw),
              ),
            ),
          ),
        ),
      )
    : null;
  const changes = card.changes.length
    ? section(
        "info",
        "Now shows",
        __wgEl(
          "dl",
          { class: "grid grid-cols-[max-content_1fr] gap-x-3 gap-y-0.5 text-xs" },
          card.changes.map((c) => [
            __wgEl("dt", { class: "font-mono text-label-2" }, c.key),
            __wgEl(
              "dd",
              { class: "flex min-w-0 items-center gap-1", title: c.from + " to " + c.to },
              __wgEl("span", { class: "truncate text-label-2" }, c.from),
              __wgIcon("chevronRight", "text-label-3"),
              __wgEl("span", { class: "truncate font-semibold" }, c.to),
            ),
          ]),
        ),
        card.moreChanges > 0 ? __wgEl("div", { class: "text-2xs text-label-2 mt-0.5" }, "+" + card.moreChanges + " more in the step panel") : null,
      )
    : null;
  const handled = card.interrupts?.length
    ? section("info", "Handled on the way", __wgEl("ul", { class: "flex flex-col gap-0.5 text-xs" }, card.interrupts.map((i) => __wgEl("li", {}, i))))
    : null;
  const calls = card.calls?.length ? callsSection() : null;
  const had = __wgById("wg-outcome");
  if (!expects && !changes && !handled && !calls) {
    had?.remove();
    return;
  }
  // The card already up (a step before on this screen) gets the new rows in place: it stays, it doesn't slide in again.
  if (had) {
    __wgSet(had, expects, changes, handled, calls);
    had.setAttribute("data-calls-open", calls?.dataset.open === "1" ? "1" : "0");
    had.classList.add("wg-in");
    return;
  }
  const el = __wgEl(
    "div",
    { id: "wg-outcome", class: "material rounded-panel px-3 py-2 flex flex-col gap-2 max-w-[min(440px,92vw)]", attrs: { "data-wg-ui": "1", "data-calls-open": calls?.dataset.open === "1" ? "1" : "0" } },
    expects,
    changes,
    handled,
    calls,
  );
  __wgAdd(el);
  requestAnimationFrame(() => el.classList.add("wg-in"));
}

/** Marks expectation `index` as checked: a tick when it held, a cross when it didn't. */
export function tickOutcome(index: number) {
  const row = __wgById("wg-outcome")?.querySelector<HTMLElement>(`.wg-outcome-row[data-index="${index}"]`);
  if (!row) return;
  const ok = row.dataset.ok === "1";
  row.dataset.state = ok ? "ok" : "fail";
  const mark = row.querySelector(".wg-outcome-mark");
  if (mark) __wgSet(mark, __wgIcon(ok ? "done" : "error", ok ? "text-green" : "text-red"));
}

/** Takes the card away; on a page the overlay isn't on yet (the first step), there's nothing to take. */
export function hideOutcome() {
  if (typeof __wgById !== "function") return;
  __wgById("wg-outcome")?.remove();
}
