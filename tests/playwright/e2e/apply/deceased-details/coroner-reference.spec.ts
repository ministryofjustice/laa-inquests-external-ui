import { test, expect } from "../../../fixtures/index.js";
import type { Locator } from "playwright-core";
import { DECEASED_CORONER_REFERENCE_MAX_CHARACTER_LENGTH } from "#src/infrastructure/locales/constants.js";
import { copy, pageTitle } from "#tests/playwright/utils/copy.js";
import {
  validateBackButton,
  validateContinueButton,
  validateCSRFToken,
  validateFormAttributes,
  validateHeader,
  continueToNextPage,
} from "../../../utils/govuk-validators.js";

const CORONER_REFERENCE = "pages.apply.deceasedDetails.coronerReference";

test.describe("Provider can", () => {
  let form: Locator;
  test.beforeEach(async ({ page }) => {
    await page.goto("/apply/deceased-details/coroner-reference");
    form = await page.getByTestId("deceased-coroner-reference-form");
  });

  test("view the deceased coroner reference page", async ({
    page,
    checkAccessibility,
  }) => {
    await validateHeader(page, copy(`${CORONER_REFERENCE}.heading`), 1);
    await validateBackButton(
      page,
      "/apply/deceased-details/client-relationship",
    );
    await validateFormAttributes(
      form,
      "/apply/deceased-details/coroner-reference",
    );
    await validateCSRFToken(form);
    await validateContinueButton(form);

    const inputField = await form.getByLabel(
      copy(`${CORONER_REFERENCE}.heading`),
    );
    await expect(inputField).toBeVisible();
    await expect(
      form.getByText(copy(`${CORONER_REFERENCE}.hint`)),
    ).toBeVisible();
    await expect(page).toHaveTitle(
      pageTitle(copy(`${CORONER_REFERENCE}.heading`)),
    );

    await checkAccessibility();
  });

  test("continue to the deceased further information page when no coroners reference provided", async ({
    page,
  }) => {
    await continueToNextPage(form, page);
    await expect(page.url()).toContain(
      "apply/deceased-details/further-information",
    );
  });

  test("shows an error when coroner reference exceeds 50 characters", async ({
    page,
  }) => {
    const inputField = form.getByLabel(copy(`${CORONER_REFERENCE}.heading`));
    await inputField.fill("a".repeat(51));

    await continueToNextPage(form, page);

    await expect(page.url()).toContain(
      "/apply/deceased-details/coroner-reference",
    );
    await expect(
      form.getByText(
        copy(
          "forms.deceasedDetails.errors.CORONER_REFERENCE_EXCEEDS_MAX_CHARACTER_LENGTH",
          { max: DECEASED_CORONER_REFERENCE_MAX_CHARACTER_LENGTH },
        ),
      ),
    ).toBeVisible();
  });
  test("fill in details, continue and navigate back with deceased details coroner reference automatically filled in", async ({
    page,
  }) => {
    const referenceInput = form.getByLabel(
      copy(`${CORONER_REFERENCE}.heading`),
    );
    await referenceInput.fill("Test");

    await continueToNextPage(form, page);

    await page.goto("/apply/deceased-details/coroner-reference");
    await expect(referenceInput).toHaveValue("Test");
  });
});
