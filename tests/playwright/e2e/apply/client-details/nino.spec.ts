import { test, expect } from "../../../fixtures/index.js";
import {
  copy,
  copyGroup,
  escapeRegExp,
  pageTitle,
} from "#tests/playwright/utils/copy.js";

const CLIENT_DETAILS_ERROR = copyGroup("forms.clientDetails.errors");
const NINO = "pages.apply.clientDetails.nino";

test.describe("Client details - NINO page", () => {
  test("renders NINO page header and back link", async ({
    page,
    checkAccessibility,
  }) => {
    await page.goto("/apply/client-details/nino");

    const backButton = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });
    const ninoHeading = await page.getByRole("heading", {
      level: 1,
      name: copy(`${NINO}.heading`),
    });

    const ninoForm = await page.getByTestId("nino-form");
    const yesRadioLabel = ninoForm.getByLabel(copy("common.yes"));
    const noRadioLabel = ninoForm.getByLabel(copy("common.no"));
    const yesInputLabel = ninoForm.getByLabel(copy(`${NINO}.ninoLabel`));
    const errorSummary = await page.getByRole("alert");
    const continueButton = ninoForm.getByRole("button");

    await expect(ninoHeading).toBeVisible();

    await expect(backButton).toBeVisible();
    await expect(backButton).toHaveAttribute(
      "href",
      "/apply/client-details/name-and-dob",
    );

    await expect(yesRadioLabel).toBeVisible();
    await expect(noRadioLabel).toBeVisible();
    await expect(yesInputLabel).toBeHidden();

    yesRadioLabel.click();

    await expect(yesInputLabel).toBeVisible();
    await yesInputLabel.fill("PC123456A");

    await expect(continueButton).toHaveText(copy("common.continue"));
    await expect(continueButton).toHaveAttribute("type", "submit");
    await continueButton.click();
    await page.waitForLoadState("domcontentloaded");
    await expect(errorSummary).not.toBeVisible();
    await expect(page.url()).toContain(
      "apply/client-details/has-prev-application",
    );

    await checkAccessibility();
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await page.goto("/apply/client-details/nino");

    await expect(page).toHaveTitle(pageTitle(copy(`${NINO}.heading`)));
  });
  test("includes the revealed field in the yes radio's accessible name", async ({
    page,
    checkAccessibility,
  }) => {
    await page.goto("/apply/client-details/nino");

    const ninoForm = page.getByTestId("nino-form");
    const yesRadio = ninoForm.locator('input[name="has-nino"][value="true"]');

    await expect(yesRadio).toHaveAccessibleName(
      new RegExp(
        `^${escapeRegExp(copy("common.yes"))}\\s+\\.\\s+${escapeRegExp(copy(`${NINO}.yesRevealHint`))}$`,
      ),
    );

    await yesRadio.check();
    await expect(ninoForm.getByLabel(copy(`${NINO}.ninoLabel`))).toBeVisible();

    await checkAccessibility();
  });
  test.describe("render validation errors", () => {
    test("if no radio selected for nino input", async ({ page }) => {
      await page.goto("/apply/client-details/nino");
      const ninoForm = await page.getByTestId("nino-form");
      const continueButton = ninoForm.getByRole("button");

      continueButton.click();
      await page.waitForLoadState("domcontentloaded");

      const errorMessageElement = ninoForm.locator("#has-nino-error");

      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        CLIENT_DETAILS_ERROR.HAS_NINO_NOT_SELECTED,
      );
    });
    test("if radio is selected but nino is not provided", async ({ page }) => {
      await page.goto("/apply/client-details/nino");
      const ninoForm = await page.getByTestId("nino-form");
      const continueButton = ninoForm.getByRole("button");
      const yesNinoChangedRadio = ninoForm.getByLabel(copy("common.yes"));
      await yesNinoChangedRadio.click();

      continueButton.click();
      await page.waitForLoadState("domcontentloaded");

      await expect(yesNinoChangedRadio).toBeChecked();
      const errorMessageElement = ninoForm.locator("#nino-input-error");

      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        CLIENT_DETAILS_ERROR.MISSING_NINO,
      );
    });
    test("if radio is selected and invalid nino is provided", async ({
      page,
    }) => {
      await page.goto("/apply/client-details/nino");
      const ninoForm = await page.getByTestId("nino-form");
      const continueButton = ninoForm.getByRole("button");
      const yesNinoChangedRadio = ninoForm.getByLabel(copy("common.yes"));
      await yesNinoChangedRadio.click();
      const ninoInput = ninoForm.getByLabel(copy(`${NINO}.ninoLabel`));
      await ninoInput.fill("123");

      continueButton.click();
      await page.waitForLoadState("domcontentloaded");

      await expect(yesNinoChangedRadio).toBeChecked();
      const errorMessageElement = ninoForm.locator("#nino-input-error");

      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        CLIENT_DETAILS_ERROR.INVALID_NINO,
      );
    });
    test("renders error summary component summarising errors", async ({
      page,
    }) => {
      await page.goto("/apply/client-details/nino");
      const ninoForm = await page.getByTestId("nino-form");
      const errorSummary = await page.getByRole("alert");
      const continueButton = await ninoForm.getByRole("button");

      await expect(errorSummary).not.toBeVisible();
      await continueButton.click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );

      const noInputError = errorSummary.getByText(
        CLIENT_DETAILS_ERROR.HAS_NINO_NOT_SELECTED,
      );
      await expect(noInputError).toBeVisible();
    });
  });
});
