import { test, expect } from "../../fixtures/index.js";
import { copy, copyGroup, pageTitle } from "#tests/playwright/utils/copy.js";
import type { Page } from "playwright-core";

const LAST_WORKING_DATE = "pages.claim.lastWorkingDate";
const LAST_WORKING_DATE_ERROR = copyGroup("forms.lastWorkingDate.errors");

test.describe("Claim - last working date", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/claim/last-working-date");
  });

  test("renders page heading", async ({ page, checkAccessibility }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${LAST_WORKING_DATE}.heading`),
      }),
    ).toBeVisible();

    await checkAccessibility();
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await expect(page).toHaveTitle(
      pageTitle(copy(`${LAST_WORKING_DATE}.heading`)),
    );
  });

  test("labels the date group with the page heading and renders the hint and continue button", async ({
    page,
  }) => {
    const form = page.getByTestId("last-working-date-form");

    await expect(
      form.getByRole("group", { name: copy(`${LAST_WORKING_DATE}.heading`) }),
    ).toBeVisible();
    await expect(
      form.getByText(copy(`${LAST_WORKING_DATE}.legend`), { exact: true }),
    ).toHaveCount(0);
    await expect(
      form.getByText(copy(`${LAST_WORKING_DATE}.hint`)),
    ).toBeVisible();
    await expect(
      form.getByRole("button", { name: copy("common.continue") }),
    ).toBeVisible();
  });

  test("strips spaces from date parts", async ({ page }) => {
    const form = page.getByTestId("last-working-date-form");
    await form.getByLabel("Day").fill("1 ");
    await form.getByLabel("Month").fill(" 1");
    await form.getByLabel("Year").fill("2025");
    await form.getByRole("button", { name: copy("common.continue") }).click();
    await expect(page).not.toHaveURL(/\/claim\/last-working-date$/v);

    await page.goto("/claim/last-working-date");
    await expect(form.getByLabel("Day")).toHaveValue("1");
    await expect(form.getByLabel("Month")).toHaveValue("1");
  });

  test.describe("shows validation errors when", () => {
    const submitDate = async (
      page: Page,
      day: string,
      month: string,
      year: string,
    ): Promise<void> => {
      const form = page.getByTestId("last-working-date-form");
      await form.getByLabel("Day").fill(day);
      await form.getByLabel("Month").fill(month);
      await form.getByLabel("Year").fill(year);
      await form.getByRole("button", { name: copy("common.continue") }).click();
    };

    test("a date part is not a whole number", async ({
      page,
      checkAccessibility,
    }) => {
      const form = page.getByTestId("last-working-date-form");
      await form
        .getByLabel("Day")
        .evaluate((input) => input.removeAttribute("maxlength"));
      await form
        .getByLabel("Month")
        .evaluate((input) => input.removeAttribute("maxlength"));
      await form
        .getByLabel("Year")
        .evaluate((input) => input.removeAttribute("maxlength"));
      await submitDate(page, "1.5", "1", "2000");

      const errorMessage = page.locator("#last-working-date-error");
      await expect(errorMessage).toBeVisible();
      await expect(errorMessage).toContainText(
        LAST_WORKING_DATE_ERROR.NOT_WHOLE_NUMBER_LAST_WORKING_DATE,
      );

      await checkAccessibility();
    });

    test("the year is not 4 digits", async ({ page, checkAccessibility }) => {
      await submitDate(page, "1", "1", "100");

      const errorMessage = page.locator("#last-working-date-error");
      await expect(errorMessage).toBeVisible();
      await expect(errorMessage).toContainText(
        LAST_WORKING_DATE_ERROR.INVALID_YEAR_LAST_WORKING_DATE,
      );

      await checkAccessibility();
    });
  });
});
