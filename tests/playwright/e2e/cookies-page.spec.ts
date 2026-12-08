import { strict as assert } from "assert";
import { test, expect } from "../fixtures/index.js";
import { copy, pageTitle } from "../utils/copy.js";

const MILLISECONDS_IN_A_SECOND = 1000;

test.use({ storageState: { cookies: [], origins: [] } });

const cookiesUrl = "/cookies";
const savedMessage = (): string =>
  copy("pages.cookies.saved", { link: copy("pages.cookies.savedLinkText") });

test.describe("View cookies page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/auth/test-login");
    await page.waitForURL("/");
  });

  test("should have the correct title", async ({ page }) => {
    await page.goto(cookiesUrl);

    await expect(page).toHaveTitle(pageTitle("Cookies"));
  });

  test("should display the page heading", async ({ page }) => {
    await page.goto(cookiesUrl);

    await expect(
      page.locator("h1.govuk-heading-l", { hasText: "Cookies" }),
    ).toBeVisible();
  });

  test("should display the essential cookies section", async ({ page }) => {
    await page.goto(cookiesUrl);

    await expect(
      page.locator("h2.govuk-heading-m", { hasText: "Essential cookies" }),
    ).toBeVisible();
    await expect(page.getByTestId("essential-cookies-table")).toBeVisible();
  });

  test("should display the analytics cookies section and radios", async ({
    page,
    checkAccessibility,
  }) => {
    await page.goto(cookiesUrl);

    await expect(
      page.locator("h2.govuk-heading-m", {
        hasText: "Analytics cookies (optional)",
      }),
    ).toBeVisible();
    await expect(page.getByTestId("analytics-cookies-table")).toBeVisible();
    await expect(
      page.getByRole("group", {
        name: "Do you want to accept analytics cookies?",
      }),
    ).toBeVisible();
    await expect(page.getByRole("radio", { name: "Yes" })).toBeVisible();
    await expect(page.getByRole("radio", { name: "No" })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Save cookie settings" }),
    ).toBeVisible();

    await checkAccessibility();
  });

  test("should display success banner on saving cookie settings", async ({
    page,
  }) => {
    await page.goto(cookiesUrl);

    await page.getByRole("radio", { name: "Yes" }).check();
    await page.getByRole("button", { name: "Save cookie settings" }).click();

    await expect(
      page.locator("div.govuk-notification-banner", {
        hasText: savedMessage(),
      }),
    ).toBeVisible();
  });

  for (const preference of ["Yes", "No"]) {
    test(`should close the cookie banner after saving ${preference} on the cookies page`, async ({
      page,
      checkAccessibility,
    }) => {
      await page.goto(cookiesUrl);

      const banner = page.getByRole("region", {
        name: "Cookies on legal aid at inquests",
        exact: true,
      });
      await expect(banner).toBeVisible();

      await page.getByRole("radio", { name: preference, exact: true }).check();
      await page.getByRole("button", { name: "Save cookie settings" }).click();

      await expect(
        page.locator("div.govuk-notification-banner", {
          hasText: savedMessage(),
        }),
      ).toBeVisible();
      await expect(banner).toBeHidden();
      await checkAccessibility();

      await page.reload();
      await expect(banner).toBeHidden();

      await page.goto("/apply");
      await expect(banner).toBeHidden();
    });
  }

  test("should have success banner link to previous page", async ({ page }) => {
    await page.goto("/apply");
    await page.getByRole("link", { name: "Cookies", exact: true }).click();
    await expect(page).toHaveURL(cookiesUrl);

    await page.getByRole("radio", { name: "Yes" }).check();
    await page.getByRole("button", { name: "Save cookie settings" }).click();

    await expect(
      page.locator("div.govuk-notification-banner", {
        hasText: savedMessage(),
      }),
    ).toBeVisible();
    await page
      .getByRole("link", { name: copy("pages.cookies.savedLinkText") })
      .click();
    await expect(page).toHaveURL("/apply");
  });

  test("should maintain selection after user saves", async ({ page }) => {
    await page.goto(cookiesUrl);

    await page.getByRole("radio", { name: "Yes" }).check();
    await page.getByRole("button", { name: "Save cookie settings" }).click();

    await expect(page.getByRole("radio", { name: "Yes" })).toBeChecked();
  });

  test("should successfully update user preference after updating cookies preferences", async ({
    page,
  }) => {
    await page.goto(cookiesUrl);

    await page.getByRole("radio", { name: "Yes" }).check();
    await page.getByRole("button", { name: "Save cookie settings" }).click();

    await expect(page.getByRole("radio", { name: "Yes" })).toBeChecked();

    await page.getByRole("radio", { name: "No" }).check();
    await page.getByRole("button", { name: "Save cookie settings" }).click();

    await expect(page.getByRole("radio", { name: "No" })).toBeChecked();
  });

  test("handles the browser blocking cookie preferences", async ({
    page,
    context,
  }) => {
    // Simulate a browser that silently drops every Set-Cookie header
    await page.route("**/cookies", async (route) => {
      if (route.request().method() !== "POST") {
        await route.continue();
        return;
      }
      const response = await route.fetch({ maxRedirects: 0 });

      await context.clearCookies({ name: "cookies_policy" });
      const headers = response
        .headersArray()
        .filter(({ name }) => name.toLowerCase() !== "set-cookie")
        .reduce<Record<string, string>>(
          (acc, { name, value }) => ({ ...acc, [name]: value }),
          {},
        );
      await route.fulfill({ response, headers });
    });

    await page.goto("/cookies");
    await page.getByRole("radio", { name: "Yes" }).check();
    await page.getByRole("button", { name: "Save cookie settings" }).click();

    expect(
      (await page.context().cookies()).find((c) => c.name === "cookies_policy"),
    ).toBeUndefined();

    await expect(
      page.locator("div.govuk-notification-banner", {
        hasText: savedMessage(),
      }),
    ).not.toBeVisible();
  });

  test("Selects No by default if no cookie is set", async ({
    page,
    context,
  }) => {
    await context.clearCookies({ name: "cookies_policy" });

    await page.goto(cookiesUrl);

    await expect(page.getByRole("radio", { name: "No" })).toBeChecked();
  });

  test.describe("Cookies preference expires and sets option back to No", () => {
    test("should revert to No after cookie expiry", async ({
      page,
      context,
    }) => {
      await context.clearCookies({ name: "cookies_policy" });

      await page.goto(cookiesUrl);
      await page.getByRole("radio", { name: "Yes" }).check();
      await page.getByRole("button", { name: "Save cookie settings" }).click();

      await expect(page.getByRole("radio", { name: "Yes" })).toBeChecked();

      const cookies = await context.cookies();
      const policy = cookies.find((cookie) => cookie.name === "cookies_policy");
      assert.ok(policy);
      await context.addCookies([
        {
          ...policy,
          expires: Math.floor(Date.now() / MILLISECONDS_IN_A_SECOND) - 1,
        },
      ]);

      await page.reload();

      await expect(page.getByRole("radio", { name: "No" })).toBeChecked();
    });
  });
});
