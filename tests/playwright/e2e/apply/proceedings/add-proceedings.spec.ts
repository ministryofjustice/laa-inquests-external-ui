import { PROCEEDING_OPTIONS } from "#src/infrastructure/locales/constants.js";
import { test, expect } from "#tests/playwright/fixtures/index.js";
import { copy, pageTitle } from "#tests/playwright/utils/copy.js";
import { validateBackButton } from "#tests/playwright/utils/govuk-validators.js";

const PROCEEDINGS = "pages.apply.proceedings";
const proceedingLabel = (proceedingId: string): string =>
  copy(`${PROCEEDINGS}.optionLabel`, {
    id: proceedingId,
    name: copy(`${PROCEEDINGS}.options.${proceedingId}.name`),
  });

test.describe("Add proceedings", () => {
  test("renders expected proceeding page heading, proceeding options and continue button", async ({
    page,
    checkAccessibility,
  }) => {
    await page.goto("/apply/proceeding");
    await validateBackButton(
      page,
      "/apply/client-details/correspondence-recipient",
    );

    const selectProceedingForm = await page.getByTestId("add-proceeding-form");
    const heading = selectProceedingForm.getByText(
      copy(`${PROCEEDINGS}.title`),
    );
    const searchHint = page.getByText(copy(`${PROCEEDINGS}.search.hint`));
    const continueButton = selectProceedingForm.getByRole("button");

    await expect(heading).toBeVisible();
    await expect(searchHint).toBeVisible();
    await expect(continueButton).toBeVisible();

    for (const option of PROCEEDING_OPTIONS) {
      const radio = await page.getByLabel(
        proceedingLabel(option.proceedingId),
        {
          exact: true,
        },
      );
      await expect(radio).toBeVisible();
    }

    await checkAccessibility();
  });

  test("sets the browser tab title from the translated page heading", async ({
    page,
  }) => {
    await page.goto("/apply/proceeding");

    await expect(page).toHaveTitle(pageTitle(copy(`${PROCEEDINGS}.title`)));
  });

  test("renders error message on clicking continue without selecting a proceeding", async ({
    page,
  }) => {
    await page.goto("/apply/proceeding");
    const selectProceedingForm = await page.getByTestId("add-proceeding-form");
    const errorSummary = await page.getByRole("alert");

    const continueButton = selectProceedingForm.getByRole("button");
    await expect(errorSummary).not.toBeVisible();

    await continueButton.click();
    const errorMessageElement = selectProceedingForm.locator(
      "#proceeding-option-error",
    );
    await expect(errorSummary).toBeVisible();
    await expect(errorSummary).toContainText(
      copy("forms.proceedings.errors.NO_PROCEEDING_SPECIFIED"),
    );

    await expect(errorMessageElement).toBeVisible();
    await expect(errorMessageElement).toContainText(
      copy("forms.proceedings.errors.NO_PROCEEDING_SPECIFIED"),
    );
  });
  test("pre-selects proceeding radio when navigating back from check-your-answers", async ({
    page,
    authorizeStep,
  }) => {
    await page.goto("/apply/proceeding");
    const selectProceedingForm = await page.getByTestId("add-proceeding-form");

    const deathInPoliceCustodyRadio = await page.getByLabel(
      proceedingLabel("IQ011"),
      { exact: true },
    );
    await deathInPoliceCustodyRadio.click();

    const continueButton = selectProceedingForm.getByRole("button");
    await continueButton.click();
    await page.waitForLoadState("domcontentloaded");

    await authorizeStep("/apply/check-your-answers");
    await page.goto("/apply/check-your-answers");

    const proceedingsSummaryList = page.getByTestId("proceedings-summary-list");
    const proceedingsChangeLink = proceedingsSummaryList.getByRole("link", {
      name: copy("common.change"),
    });
    await proceedingsChangeLink.click();
    await page.waitForLoadState("domcontentloaded");

    await expect(page.url()).toContain("/apply/proceeding");

    const radioInput = await page.locator(
      'input[name="proceeding-option"][value="IQ011"]',
    );
    await expect(radioInput).toBeChecked();
  });
});
