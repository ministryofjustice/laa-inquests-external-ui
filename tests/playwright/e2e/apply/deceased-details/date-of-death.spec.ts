import { test, expect } from "../../../fixtures/index.js";
import type { Locator, Page } from "playwright-core";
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
const DATE_OF_DEATH = "pages.apply.deceasedDetails.dateOfDeath";

test.describe("Provider can", () => {
  let form: Locator;
  test.beforeEach(async ({ page }) => {
    await page.goto("/apply/deceased-details/dod");
    form = await page.getByTestId("deceased-date-of-death-form");
  });

  test("view deceased date of death page", async ({
    page,
    checkAccessibility,
  }) => {
    await validateHeader(page, copy(`${DATE_OF_DEATH}.heading`), 1);
    await validateBackButton(page, "/apply/deceased-details/name");
    await validateFormAttributes(form, "/apply/deceased-details/dod");
    await validateCSRFToken(form);
    await validateContinueButton(form);

    const dateOfDeathInput = await form.getByText(
      copy(`${DATE_OF_DEATH}.legend`),
    );
    await expect(page).toHaveTitle(pageTitle(copy(`${DATE_OF_DEATH}.heading`)));
    await expect(dateOfDeathInput).toBeVisible();

    await checkAccessibility();
  });

  test.describe("view validation errors when", () => {
    test("clicking continue with all empty fields", async ({ page }) => {
      const inputs = {
        Day: "",
        Month: "",
        Year: "",
      };

      await testEmptyInputs(page, inputs);
    });

    test("clicking continue with day field empty", async ({ page }) => {
      const inputs = {
        Day: "",
        Month: "1",
        Year: "1990",
      };

      await testEmptyInputs(page, inputs);
    });

    test("clicking continue with month field empty", async ({ page }) => {
      const inputs = {
        Day: "1",
        Month: "",
        Year: "1990",
      };

      await testEmptyInputs(page, inputs);
    });

    test("clicking continue with year field empty", async ({ page }) => {
      const inputs = {
        Day: "1",
        Month: "1",
        Year: "",
      };

      await testEmptyInputs(page, inputs);
    });

    test("date of death is not a whole number", async ({ page }) => {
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
      await expect(page.url()).toContain("/apply/deceased-details/dod");

      const errorMessage = form.locator("#deceased-date-of-death-error");
      await expect(errorMessage).toBeVisible();
      await expect(errorMessage).toContainText(
        DECEASED_DETAILS_ERROR.NOT_WHOLE_NUMBER_DATE_OF_DEATH,
      );
    });

    test("date of death is invalid", async ({ page }) => {
      await form.getByLabel("Day").fill("31");
      await form.getByLabel("Month").fill("2");
      await form.getByLabel("Year").fill("2000");

      await continueToNextPage(form, page);

      await expect(page.url()).toContain("/apply/deceased-details/dod");
      const errorMessage = form.locator("#deceased-date-of-death-error");
      await expect(errorMessage).toBeVisible();
      await expect(errorMessage).toContainText(
        DECEASED_DETAILS_ERROR.INVALID_DATE_OF_DEATH,
      );
    });

    test("date of death year is not 4 digits", async ({ page }) => {
      await form.getByLabel("Day").fill("1");
      await form.getByLabel("Month").fill("1");
      await form.getByLabel("Year").fill("100");

      await continueToNextPage(form, page);
      await expect(page.url()).toContain("/apply/deceased-details/dod");

      const errorMessage = form.locator("#deceased-date-of-death-error");
      await expect(errorMessage).toBeVisible();
      await expect(errorMessage).toContainText(
        DECEASED_DETAILS_ERROR.INVALID_YEAR_OF_DEATH,
      );
    });

    const testEmptyInputs = async (
      page: Page,
      inputs: Record<string, string>,
    ) => {
      await page.goto("/apply/deceased-details/dod");

      const deceasedForm = await page.getByTestId(
        "deceased-date-of-death-form",
      );

      for (const [key, value] of Object.entries(inputs)) {
        const input = deceasedForm.getByLabel(key);
        input.fill(value);
      }

      const continueButton = deceasedForm.getByRole("button");
      await continueButton.click();

      const errorMessage = await deceasedForm.locator(
        "#deceased-date-of-death-error",
      );
      await expect(errorMessage).toBeVisible();
      await expect(errorMessage).toContainText(
        DECEASED_DETAILS_ERROR.MISSING_DATE_OF_DEATH_INPUT,
      );
    };
  });

  test("view auto-populated fields when the form shows validation errors", async ({
    page,
  }) => {
    const dayInput = form.getByLabel("Day");
    const monthInput = form.getByLabel("Month");
    const yearInput = form.getByLabel("Year");

    await dayInput.fill("1");
    await monthInput.fill("2");
    await yearInput.fill("abc");

    await continueToNextPage(form, page);

    await expect(dayInput).toHaveValue("1");
    await expect(monthInput).toHaveValue("2");
    await expect(yearInput).toHaveValue("abc");
  });

  test("continuing to deceased dob given valid inputs", async ({ page }) => {
    const dayInput = form.getByLabel("Day");
    const monthInput = form.getByLabel("Month");
    const yearInput = form.getByLabel("Year");

    await dayInput.fill("1");
    await monthInput.fill("1");
    await yearInput.fill("1990");

    await continueToNextPage(form, page);
    await expect(page.url()).toContain("apply/deceased-details/dob");
  });

  test("view validation error when date of death is before date of birth", async ({
    page,
  }) => {
    await form.getByLabel("Day").fill("1");
    await form.getByLabel("Month").fill("1");
    await form.getByLabel("Year").fill("2000");
    await continueToNextPage(form, page);

    const dateOfBirthForm = await page.getByTestId(
      "deceased-date-of-birth-form",
    );
    await dateOfBirthForm.getByLabel("Day").fill("1");
    await dateOfBirthForm.getByLabel("Month").fill("1");
    await dateOfBirthForm.getByLabel("Year").fill("1990");
    await continueToNextPage(dateOfBirthForm, page);

    await page.goto("/apply/deceased-details/dod");
    const dateOfDeathForm = await page.getByTestId(
      "deceased-date-of-death-form",
    );
    await dateOfDeathForm.getByLabel("Day").fill("1");
    await dateOfDeathForm.getByLabel("Month").fill("1");
    await dateOfDeathForm.getByLabel("Year").fill("1980");
    await continueToNextPage(dateOfDeathForm, page);

    await expect(page.url()).toContain("/apply/deceased-details/dod");

    const errorMessage = dateOfDeathForm.locator(
      "#deceased-date-of-death-error",
    );
    await expect(errorMessage).toBeVisible();
    await expect(errorMessage).toContainText(
      DECEASED_DETAILS_ERROR.DATE_OF_DEATH_BEFORE_DATE_OF_BIRTH,
    );
  });

  test("fill in details, continue and navigate back with deceased date of death automatically filled in", async ({
    page,
  }) => {
    const dayField = form.getByLabel("Day");
    const monthField = form.getByLabel("Month");
    const yearField = form.getByLabel("Year");

    const [day, month, year] = ["1", "1", "1990"];
    await dayField.fill(day);
    await monthField.fill(month);
    await yearField.fill(year);

    await continueToNextPage(form, page);

    await page.goto("/apply/deceased-details/dod");

    await expect(dayField).toHaveValue(day);
    await expect(monthField).toHaveValue(month);
    await expect(yearField).toHaveValue(year);
  });
});
