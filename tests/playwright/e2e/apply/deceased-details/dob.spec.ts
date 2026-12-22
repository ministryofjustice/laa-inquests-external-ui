import { test, expect } from "../../../fixtures/index.js";
import type { Locator } from "playwright-core";
import { copy, copyGroup, pageTitle } from "#tests/playwright/utils/copy.js";
import {
  continueToNextPage,
  validateBackButton,
  validateContinueButton,
  validateCSRFToken,
  validateFormAttributes,
  validateHeader,
} from "../../../utils/govuk-validators.js";

const DECEASED_DETAILS_ERROR = copyGroup("forms.deceasedDetails.errors");
const DATE_OF_BIRTH = "pages.apply.deceasedDetails.dateOfBirth";

test.describe("Provider can", () => {
  let form: Locator;
  test.beforeEach(async ({ page }) => {
    await page.goto("/apply/deceased-details/dob");
    form = await page.getByTestId("deceased-date-of-birth-form");
  });

  test("view deceased date of birth page", async ({
    page,
    checkAccessibility,
  }) => {
    await validateHeader(page, copy(`${DATE_OF_BIRTH}.heading`), 1);
    await validateBackButton(page, "/apply/deceased-details/dod");
    await validateFormAttributes(form, "/apply/deceased-details/dob");
    await validateCSRFToken(form);
    await validateContinueButton(form);

    const dateOfDeathInput = await form.getByText(
      copy(`${DATE_OF_BIRTH}.legend`),
    );
    await expect(page).toHaveTitle(pageTitle(copy(`${DATE_OF_BIRTH}.heading`)));
    await expect(dateOfDeathInput).toBeVisible();

    await checkAccessibility();
  });

  test("continue to client relationship on valid input", async ({ page }) => {
    const deceasedForm = await page.getByTestId("deceased-date-of-birth-form");

    const dayInput = deceasedForm.getByLabel("Day");
    const monthInput = deceasedForm.getByLabel("Month");
    const yearInput = deceasedForm.getByLabel("Year");

    await dayInput.fill("1");
    await monthInput.fill("1");
    await yearInput.fill("1990");

    const continueButton = deceasedForm.getByRole("button");
    await continueButton.click();
    await page.waitForLoadState("domcontentloaded");
    await expect(page.url()).toContain(
      "apply/deceased-details/client-relationship",
    );
  });

  test.describe("see validation errors when", () => {
    test("clicking continue with all empty fields", async ({ page }) => {
      const dayInput = form.getByLabel("Day");
      const monthInput = form.getByLabel("Month");
      const yearInput = form.getByLabel("Year");

      await dayInput.fill("");
      await monthInput.fill("");
      await yearInput.fill("");

      await continueToNextPage(form, page);
      await expect(page.url()).toContain("/apply/deceased-details/dob");

      const errorMessage = form.locator("#deceased-date-of-birth-error");
      await expect(errorMessage).toBeVisible();
      await expect(errorMessage).toContainText(
        DECEASED_DETAILS_ERROR.MISSING_DATE_OF_BIRTH_INPUT,
      );
    });

    test("date of birth is invalid", async ({ page }) => {
      const dayInput = form.getByLabel("Day");
      const monthInput = form.getByLabel("Month");
      const yearInput = form.getByLabel("Year");

      await dayInput.fill("1");
      await monthInput.fill("13");
      await yearInput.fill("2000");

      await continueToNextPage(form, page);
      await expect(page.url()).toContain("/apply/deceased-details/dob");

      const errorMessage = form.locator("#deceased-date-of-birth-error");
      await expect(errorMessage).toBeVisible();
      await expect(errorMessage).toContainText(
        DECEASED_DETAILS_ERROR.INVALID_DATE_OF_BIRTH,
      );
    });

    test("date of birth is not a whole number", async ({ page }) => {
      await form
        .getByLabel("Day")
        .evaluate((input) => input.removeAttribute("maxlength"));
      await form
        .getByLabel("Month")
        .evaluate((input) => input.removeAttribute("maxlength"));
      await form
        .getByLabel("Year")
        .evaluate((input) => input.removeAttribute("maxlength"));

      await form.getByLabel("Day").fill("1.5");
      await form.getByLabel("Month").fill("1");
      await form.getByLabel("Year").fill("2000");

      await continueToNextPage(form, page);
      await expect(page.url()).toContain("/apply/deceased-details/dob");

      const errorMessage = form.locator("#deceased-date-of-birth-error");
      await expect(errorMessage).toBeVisible();
      await expect(errorMessage).toContainText(
        DECEASED_DETAILS_ERROR.NOT_WHOLE_NUMBER_DATE_OF_BIRTH,
      );
    });

    test("date of birth year is not 4 digits", async ({ page }) => {
      await form.getByLabel("Day").fill("1");
      await form.getByLabel("Month").fill("1");
      await form.getByLabel("Year").fill("100");

      await continueToNextPage(form, page);
      await expect(page.url()).toContain("/apply/deceased-details/dob");

      const errorMessage = form.locator("#deceased-date-of-birth-error");
      await expect(errorMessage).toBeVisible();
      await expect(errorMessage).toContainText(
        DECEASED_DETAILS_ERROR.INVALID_YEAR_OF_BIRTH,
      );
    });

    test("date of birth is in the future", async ({ page }) => {
      const dayInput = form.getByLabel("Day");
      const monthInput = form.getByLabel("Month");
      const yearInput = form.getByLabel("Year");

      await dayInput.fill("1");
      await monthInput.fill("1");
      await yearInput.fill("3000");

      await continueToNextPage(form, page);

      const errorMessage = form.locator("#deceased-date-of-birth-error");
      await expect(errorMessage).toBeVisible();
      await expect(errorMessage).toContainText(
        DECEASED_DETAILS_ERROR.FUTURE_DATE_OF_BIRTH,
      );
    });

    test("date of birth is after date of death", async ({ page }) => {
      await page.goto("/apply/deceased-details/dod");
      const dateOfDeathForm = await page.getByTestId(
        "deceased-date-of-death-form",
      );
      await dateOfDeathForm.getByLabel("Day").fill("1");
      await dateOfDeathForm.getByLabel("Month").fill("1");
      await dateOfDeathForm.getByLabel("Year").fill("1990");
      await continueToNextPage(dateOfDeathForm, page);

      const dateOfBirthForm = await page.getByTestId(
        "deceased-date-of-birth-form",
      );
      await dateOfBirthForm.getByLabel("Day").fill("1");
      await dateOfBirthForm.getByLabel("Month").fill("1");
      await dateOfBirthForm.getByLabel("Year").fill("2000");
      await continueToNextPage(dateOfBirthForm, page);

      await expect(page.url()).toContain("/apply/deceased-details/dob");

      const errorMessage = dateOfBirthForm.locator(
        "#deceased-date-of-birth-error",
      );
      await expect(errorMessage).toBeVisible();
      await expect(errorMessage).toContainText(
        DECEASED_DETAILS_ERROR.DATE_OF_BIRTH_AFTER_DATE_OF_DEATH,
      );
    });
  });

  test("view auto-populated fields given they've filled in the date, continued and navigated back", async ({
    page,
  }) => {
    const deceasedForm = await page.getByTestId("deceased-date-of-birth-form");

    const dayInput = deceasedForm.getByLabel("Day");
    const monthInput = deceasedForm.getByLabel("Month");
    const yearInput = deceasedForm.getByLabel("Year");

    const [day, month, year] = ["1", "1", "1990"];

    await dayInput.fill(day);
    await monthInput.fill(month);
    await yearInput.fill(year);

    const continueButton = deceasedForm.getByRole("button");
    await continueButton.click();
    await page.waitForLoadState("domcontentloaded");

    await page.goto("/apply/deceased-details/dob");
    await expect(dayInput).toHaveValue(day);
    await expect(monthInput).toHaveValue(month);
    await expect(yearInput).toHaveValue(year);
  });
});
