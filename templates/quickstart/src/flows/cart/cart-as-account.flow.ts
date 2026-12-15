import { engine } from "../../../config/waygraph.config.js";
import { StandardUser } from "../../accounts/accounts.js";
import { Inventory } from "../../map/(main)/(app_base)/inventory.html/_page.block.js";
import { Cart } from "../../map/(main)/(app_base)/cart.html/_page.block.js";

/** The standard user, already signed in, fills the cart: no login steps of its own. */
export const cartAsAccountFlow = engine
  .map({ title: "Cart as a signed-in account", description: "A flow as an account starts signed in, with no login steps of its own: it fills the cart.", labels: ["cart"], as: StandardUser, memStub: true })
  .gotoPage(Inventory)
  .method(Inventory.do.addAllToCart)
  .gotoPage(Cart);
