import type { Meta, StoryObj } from "@storybook/html-vite";
// Waygraph Studio's colours, the same file the app imports (studio/inertia/css/tokens.css); the toolbar's Appearance picks `.dark`.
import tokens from "../studio/inertia/css/tokens.css?inline";

export default { title: "Studio" } satisfies Meta;
type Story = StoryObj;

const SCALE = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

const STYLE = `
${tokens}
.wgs { font: 14px/1.4 -apple-system, "Segoe UI", system-ui, sans-serif; background: var(--paper); color: var(--ink); min-height: 100vh; padding: 28px; box-sizing: border-box;
  background-image: radial-gradient(var(--dot) 1px, transparent 1px); background-size: 20px 20px; }
.wgs h2 { font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: var(--ink-soft); margin: 28px 0 10px; font-weight: 600; }
.wgs .island { background: var(--island); border: 1px solid color-mix(in srgb, var(--ink) 22%, transparent); border-radius: 12px;
  box-shadow: 0 0 .9px rgb(0 0 0 / .17), 0 0 3.1px rgb(0 0 0 / .08), 0 7px 14px rgb(0 0 0 / .05); }
.wgs .row { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.wgs .swatch { width: 64px; height: 56px; border-radius: 8px; display: flex; align-items: flex-end; padding: 4px 6px; font-size: 10px; box-sizing: border-box; }
.wgs .btn { border: 1px solid var(--island-line); background: var(--island); color: var(--ink); border-radius: 8px; padding: 6px 12px; font: inherit; }
.wgs .btn.primary { background: var(--wg-blue-500); border-color: var(--wg-blue-500); color: #fff; }
.wgs .btn.soft { background: color-mix(in srgb, var(--wg-blue-500) 12%, transparent); border-color: transparent; color: var(--wg-blue-600); }
.dark .wgs .btn.soft, .wgs.dark .btn.soft { color: var(--wg-blue-300); }
.wgs .tab { padding: 6px 12px; border-radius: 8px; color: var(--ink-soft); }
.wgs .tab.on { background: color-mix(in srgb, var(--wg-blue-500) 14%, transparent); color: var(--wg-blue-500); font-weight: 600; }
.wgs .chip { border-radius: 999px; padding: 2px 10px; font-size: 12px; border: 1px solid currentColor; }
.wgs .pass { color: var(--pass); } .wgs .fail { color: var(--fail); } .wgs .run { color: var(--run); }
.wgs .box { padding: 12px 16px; min-width: 200px; border: 2px solid var(--ink); border-radius: 6px; background: var(--paper); }
.wgs .box.start { background: var(--hatch-start); } .wgs .box.sel { background: var(--hatch-selected); border-color: var(--wg-blue-500); }
.wgs .arrow { height: 2px; width: 48px; background: var(--ink-soft); }
.wgs pre { margin: 0; padding: 12px 16px; font: 12px/1.6 ui-monospace, Menlo, monospace; }
.wgs .kwd { color: var(--code-kwd); } .wgs .str { color: var(--code-str); } .wgs .cmnt { color: var(--code-cmnt); } .wgs .fn { color: var(--code-func); } .wgs .num { color: var(--code-num); } .wgs .ty { color: var(--code-type); }
`;

function frame(inner: string, context: { globals: Record<string, unknown> }): HTMLElement {
  const root = document.createElement("div");
  root.className = "wgs" + (context.globals["appearance"] === "dark" ? " dark" : "");
  root.innerHTML = `<style>${STYLE}</style>${inner}`;
  document.body.style.margin = "0";
  return root;
}

/** The blue scale and the status, ink and code colours: what every Studio surface draws from. */
export const Palette: Story = {
  render: (_args, context) =>
    frame(
      `<h2>Waygraph blue</h2>
       <div class="row" style="gap:6px">${SCALE.map((n) => `<div class="swatch" style="background:var(--wg-blue-${n});color:${n < 400 ? "#000" : "#fff"}">${n}</div>`).join("")}</div>
       <h2>Status</h2>
       <div class="row"><span class="chip pass">passed</span><span class="chip fail">failed</span><span class="chip run">running</span><span class="chip" style="color:var(--ink-soft)">not run</span></div>
       <h2>Paper, island and ink</h2>
       <div class="row"><div class="island" style="padding:14px 18px">An island over the paper<br><span style="color:var(--ink-soft)">soft ink for secondary text</span></div></div>`,
      context,
    ),
};

/** A screen as Studio draws it: toolbar, tabs, a flow's pipeline over the dotted canvas, a run's code. */
export const Screen: Story = {
  render: (_args, context) =>
    frame(
      `<div class="island row" style="padding:8px 12px;justify-content:space-between">
         <div class="row"><b style="color:var(--wg-blue-500)">waygraph</b><span class="tab on">Map</span><span class="tab">Flows</span><span class="tab">Runs</span><span class="tab">Blocks</span></div>
         <div class="row"><button class="btn soft">Demo</button><button class="btn primary">Run</button></div>
       </div>
       <h2>Flow</h2>
       <div class="row" style="gap:0">
         <div class="box start">LoginPage</div><div class="arrow"></div>
         <div class="box sel">InventoryPage</div><div class="arrow"></div>
         <div class="box">CartPage</div>
       </div>
       <h2>Runs</h2>
       <div class="island" style="padding:6px 0;max-width:520px">
         ${[
           ["checkoutFlow", "pass", "passed", "2.4s"],
           ["loginFlow", "fail", "failed", "1.1s"],
           ["cartFlow", "run", "running", "…"],
         ]
           .map(([n, c, l, t]) => `<div class="row" style="padding:8px 16px;justify-content:space-between"><span>${n}</span><span class="row"><span class="chip ${c}">${l}</span><span style="color:var(--ink-soft)">${t}</span></span></div>`)
           .join("")}
       </div>
       <h2>Code</h2>
       <div class="island" style="max-width:520px"><pre><span class="cmnt">// src/flows/home/cart.flow.ts</span>
<span class="kwd">export const</span> <span class="fn">homeCartFlow</span> = engine
  .<span class="fn">map</span>({ title: <span class="str">"Shop"</span>, labels: [<span class="str">"shop"</span>] })
  .<span class="fn">gotoPage</span>(<span class="ty">HomePage</span>)
  .<span class="fn">method</span>(HomePage.do.addItem, { expect: [HomePage.read.cartCount.<span class="fn">is</span>(<span class="num">1</span>)] });</pre></div>`,
      context,
    ),
};
