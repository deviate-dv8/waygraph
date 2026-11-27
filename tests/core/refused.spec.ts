import { test, expect } from "@playwright/test";
import { checkpoint, defineMethodBlock, defineNavBlock, definePageBlock, Engine, MemPage, Trait, WaygraphError } from "../../src/index.js";

/** `.refused(page, landing, traits)`: the flow opens a page it isn't allowed into, and passes only on the evidence the Traits give. */

const Admin = checkpoint("AdminScreen");
const Login = checkpoint("LoginScreen");
const AdminPage = defineNavBlock({ name: "nav-admin", checkpoint: Admin, url: "https://app.test/admin", verify: [Trait.text("#who", "Admin console")] });
const LoginPage = definePageBlock({ name: "page-login", checkpoint: Login, url: "https://app.test/login" });
const engine = new Engine();

/** The fake app: /admin answers however `mode` says. */
function app(mode: "redirect" | "in-place" | "renders-anyway" | "boom") {
  return async (route: import("@playwright/test").Route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/admin") {
      if (mode === "redirect") return route.fulfill({ contentType: "text/html", body: `<script>location.replace("/login")</script>` });
      if (mode === "in-place") return route.fulfill({ contentType: "text/html", body: `<h1 id="denied">Access denied</h1>` });
      if (mode === "renders-anyway") return route.fulfill({ contentType: "text/html", body: `<h1 id="who">Admin console</h1><h2 id="denied">Access denied</h2>` });
      return route.abort("connectionrefused");
    }
    return route.fulfill({ contentType: "text/html", body: `<h1 id="notice">Please sign in</h1>` });
  };
}

test("refused: the app redirects to the login page and the Traits hold, so the step passes and the flow is on Login", async ({ page }) => {
  await page.route("https://app.test/**", app("redirect"));
  const flow = engine.map().refused(AdminPage, LoginPage, [Trait.url({ pathname: "/login" }), Trait.visible("#notice")]);
  expect(await flow.run(page.context(), new MemPage(), { page })).toEqual(Login);
  expect(flow.blocks().map((b) => b.name)).toEqual(["refused-nav-admin"]);
});

test("refused in place: the same page, with its own content gone and a message shown", async ({ page }) => {
  await page.route("https://app.test/**", app("in-place"));
  const flow = engine.map().refused(AdminPage, Admin, [Trait.visible("#denied"), Trait.absent("#who")]);
  expect(await flow.run(page.context(), new MemPage(), { page })).toEqual(Admin);
});

test("an application bug is caught: the page renders for the person, so the refusal's Traits fail the step", async ({ page }) => {
  await page.route("https://app.test/**", app("renders-anyway"));
  // The message is there, but so is the admin content: the author said it must be gone.
  const flow = engine.map().refused(AdminPage, Admin, [Trait.visible("#denied"), Trait.absent("#who")]);
  await expect(flow.run(page.context(), new MemPage(), { page })).rejects.toThrow(/absent|#who/);
});

test("refused is judged by its own Traits only: the page's arrival checks are not run, and a failed Trait is the failure", async ({ page }) => {
  await page.route("https://app.test/**", app("redirect"));
  // AdminPage's own verify (#who says Admin console) would fail on the login page; refused doesn't run it.
  const ok = engine.map().refused(AdminPage, LoginPage, [Trait.url({ pathname: "/login" })]);
  await ok.run(page.context(), new MemPage(), { page });
  // A Trait that doesn't hold fails the step with what it wanted.
  const wrong = engine.map().refused(AdminPage, LoginPage, [Trait.text("#notice", "Access denied")]);
  await expect(wrong.run(page.context(), new MemPage(), { page })).rejects.toThrow(/Access denied|Please sign in/);
});

test("an error is not a refusal: a navigation that fails fails the step instead of passing it", async ({ page }) => {
  await page.route("https://app.test/**", app("boom"));
  const flow = engine.map().refused(AdminPage, LoginPage, [Trait.url({ pathname: "/login" })]);
  await expect(flow.run(page.context(), new MemPage(), { page })).rejects.toThrow();
});

test("a refused step with no Traits is refused when the flow is built: nothing would be asserted", () => {
  try {
    engine.map().refused(AdminPage, LoginPage, []);
    throw new Error("built");
  } catch (err) {
    expect(err).toBeInstanceOf(WaygraphError);
    expect((err as WaygraphError).code).toBe("WG_MAP_REFUSED_NO_CHECKS");
  }
});

test("the flow after a refused step is typed and run from the landing page", async ({ page }) => {
  await page.route("https://app.test/**", app("redirect"));
  const Sign = defineMethodBlock({ name: "sign-in-now", from: Login, to: Login, instruction: { async act() { /* the next step plays on the login page */ } } });
  const flow = engine.map().refused(AdminPage, LoginPage, [Trait.url({ pathname: "/login" })]).method(Sign);
  expect(await flow.run(page.context(), new MemPage(), { page })).toEqual(Login);
  // @ts-expect-error: the flow is on LoginScreen, not AdminScreen
  engine.map().refused(AdminPage, LoginPage, [Trait.url({ pathname: "/login" })]).method(defineMethodBlock({ name: "needs-admin", from: Admin, to: Admin, instruction: { async act() {} } }));
});
