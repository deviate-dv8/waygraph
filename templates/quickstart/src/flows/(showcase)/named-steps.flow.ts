import { engine } from "../../../config/waygraph.config.js";
import { Login } from "../../map/(main)/(app_base)/_page.block.js";
import { Inventory } from "../../map/(main)/(app_base)/inventory.html/_page.block.js";
import { signInAsShopper } from "../(shared)/sign-in.steps.js";

export const namedStepsFlow = engine
  .map({ title: "A named group of steps", description: "Sign in is one group, written once: Studio folds its steps into one block.", labels: ["showcase"], memStub: true })
  .gotoPage(Login)
  .steps(signInAsShopper)
  .method(Inventory.do.addToCart);
