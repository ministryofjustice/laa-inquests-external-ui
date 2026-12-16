import { test, expect } from "#tests/playwright/fixtures/index.js";
import type { Locator } from "playwright-core";
import {
  DECEASED_FURTHER_INFORMATION_MAX_CHARACTER_LENGTH,
  DECEASED_FURTHER_INFORMATION_MIN_CHARACTER_LENGTH,
} from "#src/infrastructure/locales/constants.js";
import {
  copy,
  copyGroup,
  escapeRegExp,
  pageTitle,
} from "#tests/playwright/utils/copy.js";
import {
  continueToNextPage,
  validateBackButton,
  validateContinueButton,
  validateCSRFToken,
  validateFormAttributes,
  validateHeader,
} from "../../../utils/govuk-validators.js";

const DECEASED_DETAILS_ERROR = copyGroup("forms.deceasedDetails.errors");
const FURTHER_INFORMATION = "pages.apply.deceasedDetails.furtherInformation";
const furtherInformationLengthMessage = copy(
  "forms.deceasedDetails.errors.FURTHER_INFORMATION_MIN_MAX",
  {
    min: DECEASED_FURTHER_INFORMATION_MIN_CHARACTER_LENGTH,
    max: DECEASED_FURTHER_INFORMATION_MAX_CHARACTER_LENGTH,
  },
);

test.describe("Provider can", () => {
  let form: Locator;
  test.beforeEach(async ({ page }) => {
    await page.goto("/apply/deceased-details/further-information");
    form = await page.getByTestId("deceased-further-information-form");
  });

  test("view deceased details further information page", async ({
    page,
    checkAccessibility,
  }) => {
    await validateHeader(page, copy(`${FURTHER_INFORMATION}.heading`), 1);
    await validateBackButton(page, "/apply/deceased-details/coroner-reference");
    await validateFormAttributes(
      form,
      "/apply/deceased-details/further-information",
    );
    await validateCSRFToken(form);
    await validateContinueButton(form);
    await expect(page).toHaveTitle(
      pageTitle(copy(`${FURTHER_INFORMATION}.heading`)),
    );
    const yesRadio = form.getByRole("radio", { name: /^Yes\b/ });
    const noRadio = form.getByRole("radio", {
      name: copy("common.no"),
      exact: true,
    });
    const detailsInput = form.getByLabel(
      copy(`${FURTHER_INFORMATION}.detailsLabel`),
    );
    await expect(
      form.getByText(copy(`${FURTHER_INFORMATION}.hint`)),
    ).toBeVisible();
    await expect(yesRadio).toBeVisible();
    await expect(noRadio).toBeVisible();
    await expect(form.getByRole("radio")).toHaveCount(2);
    await expect(detailsInput).toBeHidden();
    await yesRadio.click();
    await expect(detailsInput).toBeVisible();

    await checkAccessibility();
  });

  test("continue to confirmation page", async ({ page }) => {
    const noRadio = form.getByRole("radio", {
      name: copy("common.no"),
      exact: true,
    });
    await noRadio.click();

    await continueToNextPage(form, page);
    await expect(page.url()).toContain("apply/public-authority");
  });

  test("includes the revealed field in the yes radio's accessible name", async ({
    checkAccessibility,
  }) => {
    const yesRadio = form.locator(
      'input[name="deceased-has-further-information"][value="true"]',
    );

    await expect(yesRadio).toHaveAccessibleName(
      new RegExp(
        `^${escapeRegExp(copy("common.yes"))}\\s+\\.\\s+${escapeRegExp(copy(`${FURTHER_INFORMATION}.yesRevealHint`))}$`,
      ),
    );

    await yesRadio.check();
    await expect(
      form.getByRole("textbox", {
        name: copy(`${FURTHER_INFORMATION}.detailsLabel`),
        exact: true,
      }),
    ).toBeVisible();

    await checkAccessibility();
  });

  test("shows an error when yes is selected without entering details", async ({
    page,
  }) => {
    await form.getByRole("radio", { name: /^Yes\b/ }).check();

    await continueToNextPage(form, page);

    await expect(page.url()).toContain(
      "/apply/deceased-details/further-information",
    );
    await expect(
      form.getByText(DECEASED_DETAILS_ERROR.FURTHER_INFORMATION_REQUIRED),
    ).toBeVisible();
    await expect(
      page.locator(".govuk-error-summary").getByRole("link", {
        name: DECEASED_DETAILS_ERROR.FURTHER_INFORMATION_REQUIRED,
      }),
    ).toHaveAttribute("href", "#deceased-further-information");
  });

  test("continues when yes is selected and N/A is entered", async ({
    page,
  }) => {
    await form.getByRole("radio", { name: /^Yes\b/ }).check();
    await form
      .getByLabel(copy(`${FURTHER_INFORMATION}.detailsLabel`))
      .fill("N/A");

    await continueToNextPage(form, page);
    await expect(page).toHaveURL(/apply\/public-authority/);
  });

  test("shows an error when no option is selected", async ({ page }) => {
    await continueToNextPage(form, page);

    await expect(page.url()).toContain(
      "/apply/deceased-details/further-information",
    );
    await expect(
      form.getByText(
        DECEASED_DETAILS_ERROR.FURTHER_INFORMATION_SELECTION_REQUIRED,
      ),
    ).toBeVisible();
  });

  test("shows an error when yes is selected and text is less than 2 characters", async ({
    page,
  }) => {
    const yesRadio = form.getByLabel(copy("common.yes"));
    await yesRadio.click();

    const infoInput = form.getByLabel(
      copy(`${FURTHER_INFORMATION}.detailsLabel`),
    );
    await infoInput.fill("a");

    await continueToNextPage(form, page);

    await expect(page.url()).toContain(
      "/apply/deceased-details/further-information",
    );
    await expect(form.getByText(furtherInformationLengthMessage)).toBeVisible();
  });

  test("shows an error when yes is selected and text exceeds 500 characters", async ({
    page,
  }) => {
    const yesRadio = form.getByLabel(copy("common.yes"));
    await yesRadio.click();

    const infoInput = form.getByLabel(
      copy(`${FURTHER_INFORMATION}.detailsLabel`),
    );
    await infoInput.fill("a".repeat(501));

    await continueToNextPage(form, page);

    await expect(page.url()).toContain(
      "/apply/deceased-details/further-information",
    );
    await expect(form.getByText(furtherInformationLengthMessage)).toBeVisible();
  });

  test("fill in details, continue and navigate back with deceased details further information automatically filled in", async ({
    page,
  }) => {
    const yesRadio = form.getByLabel(copy("common.yes"));
    await yesRadio.click();
    const yesInput = form.getByLabel(
      copy(`${FURTHER_INFORMATION}.detailsLabel`),
    );
    await yesInput.fill("Test");

    await continueToNextPage(form, page);

    await page.goto("/apply/deceased-details/further-information");
    await expect(yesRadio).toBeChecked();
    await expect(yesInput).toHaveValue("Test");
  });
});
