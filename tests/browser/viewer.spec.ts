import { test, expect } from "@playwright/test";
test("compare images, drag, swap, select a square, restore, sources", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(page.locator(".globe.ready")).toBeVisible();
  await expect(page.getByLabel("Left year", { exact: true })).toContainText(
    "2010",
  );
  await expect(page.getByLabel("Right year", { exact: true })).toContainText(
    "2025",
  );
  const handle = await page.locator(".handle").boundingBox();
  const handleY = handle!.y + handle!.height / 2;
  await page.mouse.move(handle!.x + handle!.width / 2, handleY);
  await page.mouse.down();
  await page.mouse.move(400, handleY, { steps: 6 });
  await page.mouse.up();
  const divider = page.getByRole("slider");
  await expect(divider).toHaveValue("313");
  await divider.press("ArrowRight");
  await expect(divider).toHaveValue("314");
  await page.getByLabel("Swap years").click();
  await page.getByLabel("Zoom in").click();
  await page.mouse.click(810, 365);
  await expect(page.getByRole("complementary")).toContainText(
    "Usable in both years",
  );
  await expect(page).toHaveURL(/square=r/);
  const url = page.url();
  expect(url).toContain("a=2025&b=2010");
  const other = await context.newPage();
  await other.route("**/current.json", (route) => route.abort());
  await other.goto(url);
  await expect(other.getByRole("complementary")).toBeVisible();
  await expect(other.getByRole("slider")).toHaveValue("314");
  await expect(other.getByLabel("Left year", { exact: true })).toContainText(
    "2025",
  );
  await other.getByRole("button", { name: "Sources", exact: true }).click();
  await expect(other.getByRole("dialog")).toContainText("Withheld");
  await other.locator("summary").last().click();
  await expect(other.locator("dialog details[open] .scene")).toHaveCount(6);
});
const saved =
  "/?release=blr-01&a=2020&b=2025&split=0.48&square=r07c12&layer=rgb&lon=77.70&lat=12.95&height=15000";

test("saved pair and camera survive explicit static mode and reload", async ({
  page,
}) => {
  await page.goto(saved);
  await expect(page.locator(".globe.ready")).toBeVisible();
  await expect(page.getByLabel("Left year", { exact: true })).toContainText(
    "2020",
  );
  await expect(page.getByRole("slider")).toHaveValue("480");
  await expect(page).toHaveURL(/span=17321/);
  await page.goto(saved + "&static=1");
  await expect(page.getByRole("status")).toContainText(
    "Static view · requested",
  );
  await expect(page.getByLabel("Left year", { exact: true })).toContainText(
    "2020",
  );
  await expect(page.getByLabel("Right year", { exact: true })).toContainText(
    "2025",
  );
  await expect(page.getByRole("slider")).toHaveValue("480");
  await expect(page.locator("aside")).toContainText("R07C12");
  await expect(page).toHaveURL(/span=17321/);
  const q = new URL(page.url()).searchParams;
  expect(Number(q.get("lon"))).toBeCloseTo(77.7, 5);
  expect(Number(q.get("lat"))).toBeCloseTo(12.95, 5);
  await page.getByRole("slider").press("ArrowRight");
  await expect(page).toHaveURL(/split=0.4810.*static=1/);
  await page.reload();
  await expect(page.getByRole("slider")).toHaveValue("481");
  await expect(page.getByRole("status")).toContainText(
    "Static view · requested",
  );
  await expect(page.locator(".globe")).toHaveCount(0);
});
test("missing tile switches to static imagery", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  let failed = false;
  await page.route("**/rgb/**/*.png", (route) => {
    failed = true;
    return route.abort();
  });
  await page.goto(saved);
  await expect(page.locator(".credit")).toContainText(
    "Static view · map unavailable",
  );
  await expect(page.getByRole("slider")).toHaveValue("480");
  await expect(page.getByLabel("Left year", { exact: true })).toContainText(
    "2020",
  );
  await expect(page.locator("aside")).toContainText("R07C12");
  await expect(page).toHaveURL(/span=17321/);
  expect(new URL(page.url()).searchParams.has("static")).toBe(false);
  expect(failed).toBe(true);
  await expect(page.locator(".surface img").first()).toHaveJSProperty(
    "complete",
    true,
  );
  expect(errors).toEqual([]);
});
test("touch and no WebGL", async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto("http://127.0.0.1:4186/");
  await expect(page.locator(".credit")).toHaveText(/Static view/);
  await expect(page.getByText("Bellandur Lake", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Explore a shoreline" }).tap();
  await expect(page.locator("aside")).toContainText("Pinned square");
  await expect(page.locator("aside")).toContainText("R10C05");
  await expect(page.locator(".active-crops")).toContainText("400 / 400 usable");
  await page.getByLabel("Close square").tap();
  await page.getByRole("button", { name: "2020", exact: true }).tap();
  await page.getByRole("button", { name: "Set left" }).tap();
  await expect(page.getByLabel("Left year", { exact: true })).toContainText(
    "2020",
  );
  await page.locator(".thumb").first().tap();
  await expect(page.locator("dialog")).toContainText(
    "No LT05 Tier 1 candidate",
  );
  await page.getByLabel("Close sources").tap();
  await expect(page.locator("dialog")).not.toBeVisible();
  const handle = (await page.locator(".handle").boundingBox())!;
  const client = await page.context().newCDPSession(page);
  const y = Math.round(handle.y + handle.height / 2);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: 195, y }],
  });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: 246, y }],
  });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(page.getByRole("slider")).toHaveValue("631");
  await client.detach();
  await expect(page).toHaveURL(/split=0.6308/);
});
test("bad version fails closed", async ({ page }) => {
  await page.goto("/?release=missing");
  await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
  await expect(page.locator(".map")).toHaveCount(0);
});
