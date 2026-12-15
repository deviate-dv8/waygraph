import { steps } from "waygraph";
import { Login } from "../../map/(main)/(app_base)/_page.block.js";
import { Inventory } from "../../map/(main)/(app_base)/inventory.html/_page.block.js";

/** The sign-in every shopper flow starts with, written once. Studio shows it as one folded group; open it to see its steps. */
export const signInAsShopper = steps("Sign in as the shopper", Login.checkpoint, (m) =>
  m.method(Login.do.fillUsername).method(Login.do.fillPassword).method(Login.do.submitLogin, { lands: Inventory.checkpoint }),
);
