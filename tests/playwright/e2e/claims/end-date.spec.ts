import { test, expect } from "../../fixtures/index.js";
import { copy, copyGroup, pageTitle } from "#tests/playwright/utils/copy.js";
import type { Page } from "playwright-core";

const END_DATE = "pages.claim.endDate";
const END_DATE_ERROR = copyGroup("forms.endDate.errors");

test.describe("Claim - end date", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/claim/end-date");
  });

  test("renders page heading", async ({ page, checkAccessibility }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${END_DATE}.heading`),
      }),
    ).toBeVisible();

    await checkAccessibility();
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await expect(page).toHaveTitle(pageTitle(copy(`${END_DATE}.heading`)));
  });

  test("renders the date legend, hint and continue button", async ({
    page,
  }) => {
    const form = page.getByTestId("end-date-form");

    await expect(
      form.getByRole("group", { name: copy(`${END_DATE}.legend`) }),
    ).toBeVisible();
    await expect(form.getByText(copy(`${END_DATE}.hint`))).toBeVisible();
    await expect(
      form.getByRole("button", { name: copy("common.continue") }),
    ).toBeVisible();
  });

  test.describe("shows validation errors when", () => {
    const submitDate = async (
      page: Page,
      day: string,
      month: string,
      year: string,
    ): Promise<void> => {
      const form = page.getByTestId("end-date-form");
      await form.getByLabel("Day").fill(day);
      await form.getByLabel("Month").fill(month);
      await form.getByLabel("Year").fill(year);
      await form.getByRole("button", { name: copy("common.continue") }).click();
    };

    test("a date part is not a whole number", async ({
      page,
      checkAccessibility,
    }) => {
      await submitDate(page, "1.5", "1", "2000");

      const errorMessage = page.locator("#end-date-error");
      await expect(errorMessage).toBeVisible();
      await expect(errorMessage).toContainText(
        END_DATE_ERROR.NOT_WHOLE_NUMBER_END_DATE,
      );

      await checkAccessibility();
    });

    test("the year is not 4 digits", async ({ page, checkAccessibility }) => {
      await submitDate(page, "1", "1", "100");

      const errorMessage = page.locator("#end-date-error");
      await expect(errorMessage).toBeVisible();
      await expect(errorMessage).toContainText(
        END_DATE_ERROR.INVALID_YEAR_END_DATE,
      );

      await checkAccessibility();
    });
  });
});
