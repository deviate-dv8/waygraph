// For waygraph check: flows as the planner that use what only admins are given.
import { Engine, Trait } from "waygraph";
import { AdminUser, Planner } from "../accounts/accounts.js";
import { NavApp } from "../map/app/nav.block.js";
import { Sidebar } from "../map/app/_layout.block.js";
import { AdminPage } from "../map/app/admin/admin.page.block.js";

const engine = new Engine();

/** Runs (the app shows Reports to everyone), though the planner isn't given it. */
export const plannerReportsFlow = engine.map({ as: Planner }).gotoPage(NavApp).gotoPage(Sidebar.go.reports);
/** The planner can't open the admin page. */
export const plannerAdminFlow = engine.map({ as: Planner, expectedFailure: "only admins open it" }).gotoPage(AdminPage);
/** Refused as the planner, who isn't given /admin: right, and the app shows "Not allowed". */
export const plannerRefusedFlow = engine.map({ as: Planner }).refused(AdminPage, AdminPage, [Trait.text("h1", "Not allowed")]);
/** Refused as the admin, who IS given /admin: `waygraph check` says the refusal can never be right (and it isn't). */
export const adminRefusedFlow = engine.map({ as: AdminUser, expectedFailure: "the admin is let in" }).refused(AdminPage, AdminPage, [Trait.text("h1", "Not allowed")]);
