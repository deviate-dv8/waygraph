import type { Meta, StoryObj } from "@storybook/html-vite";
// Waygraph Studio's colours, the same file the app imports (studio/inertia/css/tokens.css); the toolbar's Appearance picks `.dark`.
import tokens from "../studio/inertia/css/tokens.css?inline";
import "../studio/node_modules/@fontsource/assistant/400.css";
import "../studio/node_modules/@fontsource/assistant/600.css";
import "../studio/node_modules/@fontsource/kalam/400.css";
import "../studio/node_modules/@fontsource/kalam/700.css";

export default { title: "Studio" } satisfies Meta;
type Story = StoryObj;
type Context = { globals: Record<string, unknown> };

const SCALE = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

/** Lucide-style line icons, as the app draws them (`i-lucide-*`). */
const ICON: Record<string, string> = {
  map: '<path d="M14.1 4.5 9 3 3 5.5v15L9 18l6 2.5 6-2.5v-15l-6 2.5z"/><path d="M9 3v15"/><path d="M15 5.5v15"/>',
  flows: '<rect x="3" y="3" width="8" height="8" rx="2"/><path d="M7 11v4a2 2 0 0 0 2 2h4"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
  blocks: '<path d="M7 3 3 5.5v5L7 13l4-2.5v-5z"/><path d="M17 3l-4 2.5v5L17 13l4-2.5v-5z"/><path d="M12 11l-4 2.5v5L12 21l4-2.5v-5z"/>',
  runs: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  project: '<path d="M20 10V8a2 2 0 0 0-2-2h-7L9 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7"/><circle cx="18" cy="17" r="3"/>',
  test: '<path d="M10 2v7.5L4.5 19a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 9.5V2"/><path d="M8.5 2h7"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  tag: '<path d="M12.6 2.6a2 2 0 0 0-1.4-.6H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2 2 0 0 0 2.8 0l7.2-7.2a2 2 0 0 0 0-2.8z"/><circle cx="7.5" cy="7.5" r=".5"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.7-.9L9.6 3.9A2 2 0 0 0 7.9 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  play: '<path d="M6 3l14 9-14 9z"/>',
};
const icon = (name: string, size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;

const STYLE = `
${tokens}
.wgs { font: 14px/1.4 'Assistant', ui-sans-serif, system-ui, sans-serif; background: var(--paper); color: var(--ink); height: 100vh; display: flex; box-sizing: border-box; overflow: hidden; }
.wgs * { box-sizing: border-box; }
.wgs .hand { font-family: 'Kalam', 'Comic Sans MS', cursive; }
.wgs .mono { font-family: ui-monospace, Menlo, monospace; font-size: 12px; }
.wgs .soft { color: var(--ink-soft); }
.wgs .island { background: var(--island); border: 1px solid color-mix(in srgb, var(--ink) 22%, transparent); border-radius: 12px;
  box-shadow: 0 0 .9px rgb(0 0 0 / .17), 0 0 3.1px rgb(0 0 0 / .08), 0 7px 14px rgb(0 0 0 / .05); }
.wgs aside { padding: 12px 0 12px 12px; flex: none; z-index: 2; }
.wgs nav { width: 64px; height: 100%; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 12px 0; }
.wgs nav a { width: 52px; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 6px 0; border-radius: 6px; font-size: 11px; color: var(--ink-soft); }
.wgs nav a.on { background: var(--wg-blue-100); color: var(--wg-blue-700); }
.dark.wgs nav a.on { background: var(--wg-blue-900); color: var(--wg-blue-200); }
.wgs nav .end { margin-top: auto; display: flex; flex-direction: column; gap: 8px; align-items: center; color: var(--ink-soft); padding-bottom: 4px; }
.wgs main { position: relative; flex: 1; min-width: 0; overflow: hidden; }
.wgs main.canvas { background-image: radial-gradient(var(--dot) 1px, transparent 1px); background-size: 20px 20px; }
.wgs .pill { position: absolute; top: 12px; left: 12px; padding: 6px 12px; border-radius: 12px; font-size: 14px; color: var(--ink-soft); }
.wgs .btn { display: inline-flex; gap: 6px; align-items: center; border: 1px solid var(--island-line); background: var(--island); color: var(--ink); border-radius: 8px; padding: 4px 10px; font: inherit; font-size: 13px; }
.wgs .btn.primary { background: var(--wg-blue-500); border-color: var(--wg-blue-500); color: #fff; }
.wgs .chip { display: inline-flex; gap: 4px; align-items: center; border-radius: 6px; padding: 1px 8px; font-size: 12px; border: 1px solid color-mix(in srgb, var(--wg-blue-500) 40%, transparent); background: color-mix(in srgb, var(--wg-blue-500) 10%, transparent); color: var(--wg-blue-600); }
.dark.wgs .chip { color: var(--wg-blue-300); }
.wgs .chip.gray { border-color: var(--island-line); background: transparent; color: var(--ink-soft); }
.wgs .badge { border-radius: 999px; padding: 1px 10px; font-size: 12px; border: 1px solid currentColor; }
.wgs .pass { color: var(--pass); } .wgs .fail { color: var(--fail); } .wgs .run { color: var(--run); }
.wgs .shape { position: absolute; padding: 8px 12px; border: 2px solid var(--ink); border-radius: 4px; background: var(--paper); }
.wgs .shape.start { background: var(--hatch-start); } .wgs .shape.sel { background: var(--hatch-selected); border-color: var(--wg-blue-500); }
.wgs .shape.ok { border-color: var(--pass); } .wgs .shape.bad { border-color: var(--fail); }
.wgs .shape .t { font-size: 11px; color: var(--ink-soft); }
.wgs .shape .n { font-size: 19px; line-height: 1.1; }
.wgs .shape .u { font-size: 12px; color: var(--code-func); font-family: ui-monospace, Menlo, monospace; }
.wgs svg.edges { position: absolute; top: 0; left: 0; pointer-events: none; overflow: visible; }
.wgs .tree { position: absolute; top: 56px; left: 12px; width: 288px; padding: 12px; }
.wgs .tree .row { display: flex; gap: 8px; align-items: center; padding: 3px 0; font-size: 13px; }
.wgs .tick { width: 14px; height: 14px; border-radius: 3px; background: var(--wg-blue-500); color: #fff; display: inline-flex; align-items: center; justify-content: center; }
.wgs .bar { position: absolute; left: 12px; bottom: 12px; display: flex; gap: 16px; align-items: center; padding: 8px 14px; font-size: 13px; }
.wgs .list { border-radius: 12px; overflow: hidden; }
.wgs .list .item { display: flex; justify-content: space-between; gap: 16px; align-items: center; padding: 12px 16px; border-top: 1px solid var(--island-line); }
.wgs .list .item:first-child { border-top: 0; }
.wgs .tabs { display: flex; background: color-mix(in srgb, var(--ink) 5%, transparent); border-radius: 8px; padding: 4px; }
.wgs .tabs span { flex: 1; text-align: center; padding: 4px; border-radius: 6px; font-size: 13px; color: var(--ink-soft); }
.wgs .tabs span.on { background: var(--wg-blue-500); color: #fff; }
.wgs pre { margin: 0; padding: 10px 14px; font: 12px/1.6 ui-monospace, Menlo, monospace; }
.wgs .kwd { color: var(--code-kwd); } .wgs .str { color: var(--code-str); } .wgs .cmnt { color: var(--code-cmnt); } .wgs .fn { color: var(--code-func); } .wgs .num { color: var(--code-num); } .wgs .ty { color: var(--code-type); }
.wgs .swatch { width: 64px; height: 56px; border-radius: 8px; display: flex; align-items: flex-end; padding: 4px 6px; font-size: 10px; }
.wgs h1 { font-family: 'Kalam', cursive; font-size: 34px; font-weight: 400; margin: 0; }
.wgs h2 { font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--ink-soft); margin: 24px 0 10px; font-weight: 600; }
`;

const SECTIONS: [string, string][] = [["Map", "map"], ["Flows", "flows"], ["Blocks", "blocks"], ["Runs", "runs"], ["Project", "project"], ["Playwright", "test"]];

/** The app's frame: the left rail of icons (an island), the project's name, and a page beside it. */
function shell(active: string, body: string, context: Context, opts: { canvas?: boolean } = {}): HTMLElement {
  const root = document.createElement("div");
  root.className = "wgs" + (context.globals["appearance"] === "dark" ? " dark" : "");
  root.innerHTML = `<style>${STYLE}</style>
    <aside><nav class="island" aria-label="Waygraph">
      <span style="margin-bottom:12px;color:var(--wg-blue-500)"><svg width="44" height="22" viewBox="0 0 44 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M9 12Q16 4 24 12T38 12"/><circle cx="6" cy="11" r="3.5"/><circle cx="20" cy="11" r="3.5"/><circle cx="34" cy="11" r="3.5"/></svg></span>
      ${SECTIONS.map(([label, ic]) => `<a class="${label === active ? "on" : ""}">${icon(ic)}${label}</a>`).join("")}
      <div class="end">${icon("refresh", 18)}${icon("sun", 18)}${icon("settings", 18)}</div>
    </nav></aside>
    <main class="${opts.canvas ? "canvas" : ""}"><div class="island pill">waygraph-example-saucedemo</div>${body}</main>`;
  document.body.style.margin = "0";
  return root;
}

const pageBox = (x: number, y: number, name: string, url: string, cls = "") =>
  `<div class="shape ${cls}" style="left:${x}px;top:${y}px;width:190px"><div class="t">1 do · 2 flows</div><div class="n hand">${name}</div><div class="u">${url}</div></div>`;

/** The map: pages by address with the moves between them, the page tree, the key and counts. */
export const Map: Story = {
  render: (_a, context) =>
    shell(
      "Map",
      `<svg class="edges" width="1000" height="600">
         <g fill="none" stroke="var(--ink-soft)" stroke-width="1.6"><path d="M610 136 C655 136 655 236 700 236"/><path d="M610 136 C650 136 660 366 700 366"/><path d="M700 366 C650 366 660 425 610 425" stroke-dasharray="5 4"/></g>
       </svg>
       <div class="island tree"><div class="row"><b style="font-size:15px">Pages</b><span class="soft">4 of 4 shown</span></div>
         ${["LoginPage /", "InventoryPage /inventory.html", "CartPage /cart.html", "CheckoutInfoPage /checkout-step-one.html"].map((r) => `<div class="row"><span class="tick">${icon("check", 10)}</span>${icon("folder", 14)}<span>${r}</span></div>`).join("")}</div>
       ${pageBox(420, 100, "LoginPage", "/", "start")}${pageBox(700, 200, "InventoryPage", "/inventory.html", "sel")}${pageBox(700, 330, "CartPage", "/cart.html")}${pageBox(420, 380, "CheckoutInfo", "/checkout-step-one.html")}
       <div class="island bar"><span class="chip">nav</span><span class="chip gray">method</span><span class="chip" style="color:var(--pass)">api</span><span class="soft">9 pages</span><span class="soft">28 Blocks</span><span class="soft">19 flows</span></div>`,
      context,
      { canvas: true },
    ),
};

/** The flows list: scenarios by folder with their labels, steps and newest run. */
export const Flows: Story = {
  render: (_a, context) =>
    shell(
      "Flows",
      `<div style="position:absolute;inset:0;overflow:auto;padding:56px 16px 24px"><div style="max-width:880px;margin:0 auto">
         <h1>Flows</h1><p class="soft" style="margin:4px 0 16px">19 scenarios, each a path through the app's pages.</p>
         <div class="tabs"><span class="on">All 19</span><span>Failing 1</span><span>Passing 3</span><span>Not run 15</span></div>
         <div class="row" style="display:flex;gap:6px;margin:14px 0">${["showcase 3", "smoke 2", "api 2", "auth 4", "cart 7"].map((l) => `<span class="chip gray">${l}</span>`).join("")}</div>
         <div class="list island">
           ${[
             ["Smoke", "Sign in and add an item: the shortest path through the shop.", "smokeFlow", "smoke", "5 steps", "<span class='badge pass'>passed</span>"],
             ["Credentials from mem stubs", "The flow fills them from the stubs.", "memStubDemoFlow", "showcase", "2 steps", "<span class='soft'>never run</span>"],
             ["Sign in, then check the backend", "A real HTTP check after the UI login.", "apiDemoFlow", "api", "5 steps", "<span class='badge fail'>failed</span>"],
             ["Browse, then sign out", "Open a product, go back, use the menu.", "catalogLogoutFlow", "auth", "6 steps", "<span class='badge run'>running</span>"],
           ]
             .map(([t, d, n, l, s, st]) => `<div class="item"><div><div style="font-size:16px">${t}</div><div class="soft" style="font-size:12px">${d}</div><div class="mono soft">${n}</div></div><div style="display:flex;gap:8px;align-items:center"><span class="chip">${icon("tag", 12)}${l}</span><span class="chip gray">${s}</span>${st}</div></div>`)
             .join("")}
         </div></div></div>`,
      context,
    ),
};

/** A run, step by step on the canvas, with its status card and the flow's code beside it. */
export const Run: Story = {
  render: (_a, context) =>
    shell(
      "Runs",
      `<svg class="edges" width="1000" height="600"><g fill="none" stroke="var(--pass)" stroke-width="2"><path d="M290 136H370"/><path d="M570 136H650"/><path d="M750 172 C750 250 190 220 190 300"/></g></svg>
       <div class="shape ok" style="left:90px;top:100px;width:200px"><div class="t">step 1 · page &nbsp; 272 ms</div><div class="n hand">page-login</div><div class="u">/</div></div>
       <div class="shape ok" style="left:370px;top:100px;width:200px"><div class="t">step 2 · method &nbsp; 278 ms</div><div class="n hand">fill-username</div><div class="u">/</div></div>
       <div class="shape ok" style="left:650px;top:100px;width:200px"><div class="t">step 3 · method &nbsp; 210 ms</div><div class="n hand">submit-login</div><div class="u">/inventory.html</div></div>
       <div class="shape bad" style="left:90px;top:300px;width:200px"><div class="t">step 4 · method &nbsp; 1.1 s</div><div class="n hand">add-to-cart</div><div class="u">/inventory.html</div></div>
       <div class="island" style="position:absolute;right:12px;top:12px;width:420px;font-size:12px"><div style="padding:8px 14px;display:flex;justify-content:space-between"><span>Flow code</span><span class="soft">follow the run ☑</span></div>
         <pre style="border-top:1px solid var(--island-line)"><span class="kwd">export const</span> <span class="fn">checkoutFlow</span> = engine
  .<span class="fn">map</span>({ title: <span class="str">"Check out"</span> })
  .<span class="fn">gotoPage</span>(<span class="ty">Login</span>)
  .<span class="fn">method</span>(Login.do.fillUsername)
  .<span class="fn">method</span>(Inventory.do.addToCart, { expect: [Cart.read.count.<span class="fn">is</span>(<span class="num">1</span>)] })</pre></div>
       <div class="island" style="position:absolute;left:12px;bottom:12px;padding:12px 14px;width:400px">
         <div style="display:flex;gap:10px;align-items:center"><span class="badge fail">failed</span><span class="hand" style="font-size:22px">checkoutFlow</span></div>
         <div class="soft" style="font-size:12px;margin:4px 0 10px">just now · 5.9 s · 4 steps</div>
         <div style="display:flex;gap:8px"><span class="btn primary">${icon("play", 13)}Run again</span><span class="btn">Demo again</span><span class="btn">Video</span></div></div>`,
      context,
      { canvas: true },
    ),
};

/** The blue scale and the status, ink and code colours: what every Studio surface draws from. */
export const Palette: Story = {
  render: (_a, context) => {
    const root = shell(
      "Project",
      `<div style="position:absolute;inset:0;overflow:auto;padding:56px 24px">
         <h2>Waygraph blue</h2>
         <div style="display:flex;gap:6px">${SCALE.map((n) => `<div class="swatch" style="background:var(--wg-blue-${n});color:${n < 400 ? "#000" : "#fff"}">${n}</div>`).join("")}</div>
         <h2>Status</h2>
         <div style="display:flex;gap:10px"><span class="badge pass">passed</span><span class="badge fail">failed</span><span class="badge run">running</span><span class="badge soft">not run</span></div>
         <h2>Paper, island and ink</h2>
         <div class="island" style="padding:14px 18px;display:inline-block">An island over the paper<br><span class="soft">soft ink for secondary text</span></div>
         <h2>Code</h2>
         <div class="island" style="max-width:520px"><pre><span class="cmnt">// keywords, strings, names, types, numbers</span>
<span class="kwd">export const</span> <span class="fn">flow</span> = engine.<span class="fn">map</span>({ title: <span class="str">"Shop"</span> }).<span class="fn">gotoPage</span>(<span class="ty">HomePage</span>); <span class="num">1</span></pre></div></div>`,
      context,
    );
    return root;
  },
};

/** The sequence of a test: a lane per worker, a bar per flow, a gap where a flow waited for what it follows. */
export const Sequence: Story = {
  render: (_a, context) => {
    const lane = (name: string, bars: [string, number, number, string][]) =>
      `<div style="display:flex;align-items:center;margin-top:20px"><span class="mono" style="width:130px;flex:none">${name}</span>
        <div style="position:relative;height:36px;flex:1;border-radius:6px;background:color-mix(in srgb,var(--ink) 5%,transparent)">
          ${bars.map(([n, from, to, tone]) => `<div style="position:absolute;top:2px;bottom:2px;left:${from}%;width:${to - from}%;border:1px solid var(--${tone});background:color-mix(in srgb,var(--${tone}) 18%,transparent);border-radius:5px;padding:0 6px;display:flex;align-items:center;font-size:12px;overflow:hidden;white-space:nowrap">${n}</div>`).join("")}</div></div>`;
    return shell(
      "Runs",
      `<div style="position:absolute;inset:0;overflow:auto;padding:56px 24px"><div style="max-width:900px;margin:0 auto">
         <h1>Sequence</h1><p class="soft" style="margin:4px 0 16px">How waygraph test plays in parallel: a lane is a worker, a bar is a flow.</p>
         <div class="island" style="padding:16px"><p class="soft" style="font-size:13px">It took 31.0 s on 3 lanes; one lane would take 64.2 s (2.1x).</p>
           ${lane("worker 1", [["setupFlow", 0, 14, "pass"], ["checkout/guest", 14, 46, "pass"], ["reportFlow", 70, 100, "pass"]])}
           ${lane("worker 2", [["loginFlow", 0, 20, "pass"], ["checkout/member", 20, 60, "fail"]])}
           ${lane("worker 3", [["apiDemoFlow", 0, 52, "pass"], ["cartFlow", 52, 70, "run"]])}
         </div></div></div>`,
      context,
    );
  },
};

