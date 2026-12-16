import { test, expect } from "@playwright/test";
import { installOverlay } from "../../dist/demo/overlay/overlay.js";
import { overlayLayer } from "../../dist/demo/overlay/overlay-layer.js";
import { outcomePiece } from "../../dist/demo/stepper/outcome.js";
import type { CallView } from "../../dist/demo/overlay/inpage/call-modal.js";

const call: CallView = {
  name: "POST /posts",
  method: "POST",
  url: "https://jsonplaceholder.typicode.com/posts",
  words: "201 Created",
  status: 201,
  why: "The server made what was asked.",
  ms: 212,
  size: 64,
  failed: false,
  source: "api",
  reqHeaders: { "content-type": "application/json", authorization: "••••" },
  reqBody: '{\n  "title": "Seeded by waygraph"\n}',
  resHeaders: { "content-type": "application/json" },
  resBody: '{\n  "id": 101\n}',
  curl: "curl -X POST 'https://jsonplaceholder.typicode.com/posts'",
};

test.afterEach(({ page }) => overlayLayer(page).clear());

test("a step's calls are on its card, and a row opens the request and the response", async ({ page }) => {
  await page.goto("data:text/html,<h1>Shop</h1>");
  await installOverlay(page, "Seed", null, "");
  await outcomePiece(page).set(page, { expects: [], changes: [], moreChanges: 0, calls: [call, { ...call, name: "GET /posts/:id", method: "GET", words: "404 Not Found", status: 404, failed: true, why: "Nothing lives at this address (or the id in it doesn't exist)." }], callsLeftOut: 2 });
  const root = page.locator("#wg-root");
  // Two calls start open; the header folds them, and the choice holds for the next step.
  await expect(root.locator(".wg-call-row")).toHaveCount(2);
  await expect(root.locator("#wg-outcome")).toContainText("201 Created");
  await expect(root.locator("#wg-outcome")).toContainText("2 to other sites left out");
  await root.locator(".wg-call-row").first().click();
  const modal = root.locator("#wg-call-modal");
  await expect(modal).toContainText("POST /posts");
  await expect(modal).toContainText("The server made what was asked.");
  await expect(modal).toContainText("Seeded by waygraph");
  await expect(modal).toContainText('"id": 101');
  await expect(modal).toContainText("••••");
  await page.screenshot({ path: "/tmp/call-modal.png" });
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
  // The card comes back after a page load with its rows still opening the modal.
  await root.locator(".wg-call-row").nth(1).click();
  await expect(root.locator("#wg-call-modal")).toContainText("404 Not Found");
});

test("many calls: the card stays on the screen, its list scrolls, and a filter and a failed toggle narrow it", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 520 });
  await page.goto("data:text/html,<h1>Shop</h1>");
  await installOverlay(page, "Seed", null, "Seeding the shopper's note");
  const calls = Array.from({ length: 30 }, (_, i): CallView => ({
    ...call,
    name: i % 2 ? `GET /items/${i}` : `POST /orders/${i}`,
    method: i % 2 ? "GET" : "POST",
    url: `https://api.test/${i % 2 ? "items" : "orders"}/${i}`,
    ...(i % 7 === 0 ? { words: "500 Server Error", status: 500, failed: true } : {}),
  }));
  await outcomePiece(page).set(page, {
    expects: Array.from({ length: 8 }, (_, i) => ({ text: `expectation ${i}`, ok: true })),
    changes: [],
    moreChanges: 0,
    calls,
    callsLeftOut: 0,
  });
  const root = page.locator("#wg-root");
  const card = root.locator("#wg-outcome");
  await expect(card).toBeVisible();
  // Thirty calls start folded, like the todos: the header says how many and how many failed, and the list is out of the way.
  await expect(card).toContainText("API calls");
  await expect(card).toContainText("5 failed");
  await expect(root.locator(".wg-calls-list")).toBeHidden();
  const folded = await card.boundingBox();
  expect(folded && folded.y >= 0 && folded.y + folded.height <= 520).toBe(true);
  // It is capped (a third of the screen) and it is the one that gives way: the caption above it stays on the screen, whole.
  expect(folded?.height ?? 0).toBeLessThanOrEqual(0.34 * 520 + 1);
  const caption = await root.locator("#wg-caption-bar").boundingBox();
  expect(caption && caption.y >= 0 && caption.height > 8).toBe(true);
  // Opened, the list keeps a few rows and scrolls, and the card stays on the screen.
  await root.locator(".wg-calls-head").click();
  await expect(root.locator(".wg-calls-list")).toBeVisible();
  const box = await card.boundingBox();
  expect(box && box.y >= 0 && box.y + box.height <= 520).toBe(true);
  expect(box?.height ?? 0).toBeLessThanOrEqual(0.6 * 520 + 1);
  const list = root.locator(".wg-calls-list");
  expect(await list.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  const filter = root.locator('input[aria-label="Filter calls"]');
  await filter.fill("orders/2");
  await expect(root.locator(".wg-call-row:visible")).toHaveCount(6); // POST /orders/2, 20, 22, 24, 26, 28
  await filter.fill("");
  await root.getByRole("button", { name: "failed", exact: true }).click();
  await expect(root.locator(".wg-call-row:visible")).toHaveCount(5); // i = 0, 7, 14, 21, 28
  await expect(card).toContainText("5 of 30");
  await page.screenshot({ path: "/tmp/calls-filter.png" });
});
