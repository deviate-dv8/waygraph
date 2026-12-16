import { pane } from "waygraph";
import { engine } from "../../../config/waygraph.config.js";
import { ProblemUser, StandardUser } from "../../accounts/accounts.js";
import { Inventory } from "../../map/(main)/(app_base)/inventory.html/_page.block.js";
import { Cart } from "../../map/(main)/(app_base)/cart.html/_page.block.js";

const Standard = pane("standard", { as: StandardUser });
const Problem = pane("problem", { as: ProblemUser });

/** Two shoppers add to their carts at the same moment: neither cart sees the other's item. */
export const shopTogetherFlow = engine
  .map({ title: "Two shoppers at once", description: "Both add an item at the same time; each cart has one item.", labels: ["cart", "panes"], memStub: true, panes: [Standard, Problem] })
  .in(Standard).gotoPage(Inventory)
  .in(Problem).gotoPage(Inventory)
  .together(
    (m) => m.in(Standard).method(Inventory.do.addToCart),
    (m) => m.in(Problem).method(Inventory.do.addToCart),
  )
  .in(Standard).gotoPage(Cart, { expect: [Cart.check("one item", ({ lines }) => lines.length === 1)] })
  .in(Problem).gotoPage(Cart, { expect: [Cart.check("one item", ({ lines }) => lines.length === 1)] });
