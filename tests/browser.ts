import { chromium } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";
import { randomInt, randomUUID } from "node:crypto";
import assert from "node:assert/strict";
assert(
  !process.env.DATABASE_URL && !process.env.TWILIO_SERVICE_SID,
  "Requires an isolated, unconfigured dev server",
);
const origin = "http://localhost:3000";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.setDefaultTimeout(16000);
const errors: string[] = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("response", async (r) => {
  if (r.status() >= 400 && r.url().includes("/api/"))
    console.log(r.status(), r.url(), await r.text().catch(() => ""));
});
mkdirSync(".local", { recursive: true });
async function screen(name: string) {
  await page.waitForTimeout(700);
  await page.screenshot({ path: ".local/" + name + ".png" });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
    "Overflow " + name,
  );
}
const email = randomUUID() + "@example.test";
const password = randomUUID();
const go = (path: string) => page.goto(origin + path);
const fill = (key: string, v: string) =>
  page
    .locator('[name="' + key + '"]')
    .first()
    .fill(v);
const click = (name: string) =>
  page.getByRole("button", { name, exact: true }).first().click();
try {
  const http = page.request;
  const post = (key: string, data: any) =>
    http.post(origin + "/api/" + key, { headers: { Origin: origin }, data });
  assert.equal((await http.get(origin + "/api/sample/0")).status(), 401);
  assert.equal((await http.get(origin + "/api/state")).status(), 200);
  assert.equal(
    (await (await http.get(origin + "/api/state")).json()).smsMode,
    "preview",
  );
  assert.equal(
    (await http.post(origin + "/api/signup", { data: {} })).status(),
    403,
  );
  await go("/");
  await page.waitForSelector(".auth");
  for (const [width, height] of [
    [1440, 900],
    [820, 1180],
    [360, 800],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await screen("login" + width);
  }
  await page.getByLabel("Language").selectOption("mr");
  await page.getByText("पुन्हा स्वागत आहे").waitFor();
  await page.getByLabel("Language").selectOption("en");
  await click("Create account");
  await fill("email", email);
  await fill("password", password);
  await page.locator("form .primary").click();
  await fill("name", "Browser test");
  await fill("phone", "9" + randomInt(100000000, 999999999));
  await click("Generate test OTP");
  await page.waitForSelector(".otp");
  assert.equal((await http.get(origin + "/api/sample/0")).status(), 401);
  assert.equal((await post("sms", {})).status(), 429);
  assert.equal((await post("otp", { code: "000000" })).status(), 400);
  const code = await page.locator(".preview-code strong").innerText();
  assert.match(code, /^\d{6}$/);
  assert.equal((await http.get(origin + "/api/state")).status(), 200);
  assert(
    !(await (await http.get(origin + "/api/state")).text()).includes(code),
  );
  await page.getByText("Enter the test code below. No SMS was sent.").waitFor();
  await fill("code", code);
  await click("Verify & continue");
  await page.waitForSelector(".hero");
  assert.equal((await http.get(origin + "/api/admin")).status(), 403);
  assert.equal((await post("admin/settings", { mode: true })).status(), 403);
  for (const [width, height] of [
    [390, 844],
    [360, 800],
    [820, 1180],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await screen("home" + width);
  }
  await go("/collections");
  await page.waitForSelector("article");
  await page.getByRole("searchbox").fill("Paayal");
  assert.equal(await page.locator("article").count(), 3);
  await page.locator("article .heart").first().click();
  await page.waitForSelector("article .heart[aria-pressed=true]");
  await page.locator("article a").first().click();
  await page.waitForSelector(".gallery");
  await screen("product");
  await click("Add to bag");
  await page.getByText("Added to your bag").waitFor();
  await go("/bag");
  await click("Get a quotation");
  await page.waitForSelector(".paper");
  await go("/addresses");
  await fill("address", "Test address only");
  await fill("pin", "123456");
  await click("Save");
  await page.getByText(/Test address only/).waitFor();
  await go("/");
  await page.waitForSelector("#custom");
  await page.locator("#custom textarea").fill("Test request");
  await page
    .locator("#custom input[type=file]")
    .setInputFiles("samples/0.webp");
  await page.locator("#custom .primary").click();
  await page.getByText(/Request received/).waitFor();
  await go("/requests");
  await page.getByText(/Test request/).waitFor();
  await go("/account");
  await page.waitForSelector(".account");
  await click("Sign out");
  await page.waitForURL("**/login");
  await click("Forgot password?");
  await fill("email", email);
  await click("Send reset link");
  await page.getByText(/reset link has been sent/).waitFor();
  const url = readFileSync(".local/outbox.log", "utf8")
    .trim()
    .split(" ")
    .pop()!;
  assert(url.startsWith(origin + "/reset#"));
  await page.goto(url);
  await page.getByRole("heading", { name: "Reset password" }).waitFor();
  const newPassword = randomUUID();
  await fill("password", newPassword);
  await click("Reset password");
  await page.getByText(/Password updated/).waitFor();
  assert.equal(
    (
      await post("reset", { password: newPassword, token: url.split("#")[1] })
    ).status(),
    400,
  );
  await fill("email", email);
  await fill("password", newPassword);
  await click("Sign in");
  await page.waitForSelector("[name=phone]");
  assert(
    (await page.locator("[name=phone]").getAttribute("readonly")) !== null,
  );
  await page.waitForTimeout(31000);
  await click("Generate test OTP");
  await page.waitForSelector(".otp");
  await page
    .getByRole("button", { name: "Resend code", exact: true })
    .click({ timeout: 40000 });
  await page.getByRole("button", { name: /Resend code \d+s/ }).waitFor();
  await fill("code", await page.locator(".preview-code strong").innerText());
  await click("Verify & continue");
  await page.waitForSelector(".hero");
  await go("/account");
  await page.waitForSelector(".account");
  page.once("dialog", (dialog) => dialog.accept());
  await click("Delete account");
  await page.waitForSelector(".auth");
  assert.deepEqual(errors, []);
  console.log("Browser journeys passed");
} catch (e) {
  console.error(
    errors,
    await page
      .locator("body")
      .innerText()
      .catch(() => ""),
  );
  await page.screenshot({ path: ".local/failure.png" });
  throw e;
} finally {
  await browser.close();
}
