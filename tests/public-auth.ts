import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

// Read-only smoke check of the public setup-pending experience.
const origin =
  process.env.APP_URL || "https://silver.abhishek-jewellers.workers.dev";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [width, height] of [
    [390, 844],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto(origin + "/login");
    for (const signup of [false, true, false]) {
      const name = signup ? "Sign up" : "Sign in";
      await page
        .getByRole("navigation", { name: "Account" })
        .getByRole("button", { name, exact: true })
        .click();
      await page
        .getByRole("heading", {
          name: signup ? "Create account" : "Welcome back",
        })
        .waitFor();
      assert.equal(new URL(page.url()).pathname, signup ? "/signup" : "/login");
      for (const key of ["email", "password"]) {
        const input = page.locator("input[name=" + key + "]");
        assert((await input.isVisible()) && (await input.isDisabled()));
      }
      assert(await page.locator("form .primary").isDisabled());
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      );
      if (signup) {
        await page.reload();
        await page.getByRole("heading", { name: "Create account" }).waitFor();
      }
    }
    await page.goto(origin + "/");
    await page.locator(".auth-tabs").waitFor();
    await page.locator(".auth-notice a").click();
    await page.waitForURL("**/contact");
    await page.locator("a[href^='tel:']").waitFor();
    console.log(width, "passed");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
