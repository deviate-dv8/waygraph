import { Trait } from "waygraph";
import { engine } from "../../../config/waygraph.config.js";
import { Login } from "../../map/(main)/(app_base)/_page.block.js";
import { LoginSel } from "../../map/(main)/(app_base)/_sel.js";
import { Inventory } from "../../map/(main)/(app_base)/inventory.html/_page.block.js";

/** Nobody is signed in: the catalogue's address sends the visitor to the login page and says why. */
export const signedOutRefusedFlow = engine
  .map({
    title: "A signed-out visitor can't open the catalogue",
    description: "Opening /inventory.html with no session lands on the login page, with the error banner naming the page.",
    labels: ["auth"],
    sessionReset: true,
  })
  .refused(Inventory, Login, [
    Trait.url({ pathname: "/" }),
    Trait.visible(LoginSel.loginButton),
    Trait.contains(LoginSel.errorBanner, "only access '/inventory.html' when you are logged in"),
  ]);
