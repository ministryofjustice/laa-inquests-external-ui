import { test, expect } from "../../../fixtures/index.js";
import { MAX_APP_REF_LENGTH } from "#src/infrastructure/locales/constants.js";
import {
  copy,
  copyGroup,
  escapeRegExp,
  pageTitle,
} from "#tests/playwright/utils/copy.js";

const CLIENT_DETAILS_ERROR = copyGroup("forms.clientDetails.errors");
const PREV_APPLICATION = "pages.apply.clientDetails.previousApplication";

test.describe("Previous application", () => {
  test("renders basic heading, back link, and expected copy text", async ({
    page,
    checkAccessibility,
  }) => {
    await page.goto("/apply/client-details/has-prev-application");
    const clientDetailsHeading = await page.getByRole("heading", {
      level: 1,
      name: copy(`${PREV_APPLICATION}.heading`),
    });
    await expect(clientDetailsHeading).toBeVisible();

    const backButton = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });
    await expect(backButton).toBeVisible();
    await expect(backButton).toHaveAttribute(
      "href",
      "/apply/client-details/nino",
    );

    const descriptionText = page.getByText(
      copy(`${PREV_APPLICATION}.hintIntro`),
    );
    await expect(descriptionText).toBeVisible();
    await expect(
      page.getByText(copy(`${PREV_APPLICATION}.hintControlledWork`)),
    ).toBeVisible();

    await expect(page).toHaveTitle(
      pageTitle(copy(`${PREV_APPLICATION}.heading`)),
    );

    await checkAccessibility();
  });
  test("includes the revealed field in the yes radio's accessible name", async ({
    page,
    checkAccessibility,
  }) => {
    await page.goto("/apply/client-details/has-prev-application");

    const form = page.getByTestId("has-prev-application-form");
    const yesRadio = form.locator(
      'input[name="has-prev-application"][value="true"]',
    );

    await expect(yesRadio).toHaveAccessibleName(
      new RegExp(
        `^${escapeRegExp(copy("common.yes"))}\\s+\\.\\s+${escapeRegExp(copy(`${PREV_APPLICATION}.yesRevealHint`))}$`,
      ),
    );

    await yesRadio.check();
    await expect(
      form.getByLabel(copy(`${PREV_APPLICATION}.referenceLabel`)),
    ).toBeVisible();

    await checkAccessibility();
  });
  test("renders expected input fields and labels in form", async ({ page }) => {
    await page.goto("/apply/client-details/has-prev-application");
    const prevApplicationStatusForm = await page.getByTestId(
      "has-prev-application-form",
    );
    await expect(prevApplicationStatusForm).toBeVisible();

    const yesRadioLabel = prevApplicationStatusForm.getByLabel(
      copy("common.yes"),
    );
    const noRadioLabel = prevApplicationStatusForm.getByRole("radio", {
      name: copy("common.no"),
      exact: true,
    });
    const dontKnowRadioLabel = prevApplicationStatusForm.getByLabel(
      copy(`${PREV_APPLICATION}.dontKnow`),
    );
    const yesInputLabel = prevApplicationStatusForm.getByLabel(
      copy(`${PREV_APPLICATION}.referenceLabel`),
    );
    await expect(yesRadioLabel).toBeVisible();
    await expect(noRadioLabel).toBeVisible();
    await expect(dontKnowRadioLabel).toBeVisible();
    await expect(yesInputLabel).toBeHidden();

    yesRadioLabel.click();
    await expect(yesInputLabel).toBeVisible();
  });
  test("continue button posts to expected URL", async ({ page }) => {
    await page.goto("/apply/client-details/has-prev-application");
    const prevApplicationStatusForm = await page.getByTestId(
      "has-prev-application-form",
    );
    const errorSummary = await page.getByRole("alert");
    await expect(errorSummary).not.toBeVisible();

    const continueButton = prevApplicationStatusForm.getByRole("button");
    const noRadio = prevApplicationStatusForm.getByRole("radio", {
      name: copy("common.no"),
      exact: true,
    });
    await noRadio.click();

    await expect(continueButton).toHaveText(copy("common.continue"));
    await expect(continueButton).toHaveAttribute("type", "submit");

    await continueButton.click();
    await page.waitForLoadState("domcontentloaded");

    await expect(errorSummary).not.toBeVisible();
    await expect(page.url()).toContain("apply/client-details/home-address");
  });
  test("Don't know continues to the home address page", async ({ page }) => {
    await page.goto("/apply/client-details/has-prev-application");
    const prevApplicationStatusForm = page.getByTestId(
      "has-prev-application-form",
    );

    await prevApplicationStatusForm
      .getByLabel(copy(`${PREV_APPLICATION}.dontKnow`))
      .check();
    await prevApplicationStatusForm
      .getByRole("button", { name: copy("common.continue") })
      .click();

    await expect(page).toHaveURL(/apply\/client-details\/home-address/);
  });
  test("renders error message and summary when no input selected", async ({
    page,
  }) => {
    await page.goto("/apply/client-details/has-prev-application");
    const prevApplicationStatusForm = await page.getByTestId(
      "has-prev-application-form",
    );
    const errorSummary = await page.getByRole("alert");
    await expect(errorSummary).not.toBeVisible();

    const continueButton = prevApplicationStatusForm.getByRole("button");

    await continueButton.click();
    await page.waitForLoadState("domcontentloaded");

    await expect(errorSummary).toBeVisible();
    await expect(errorSummary).toContainText(copy("common.errorSummaryTitle"));
    await expect(errorSummary).toContainText(
      CLIENT_DETAILS_ERROR.HAS_PREV_APPLICATION_NOT_SELECTED,
    );

    const errorMessageElement = prevApplicationStatusForm.locator(
      "#has-prev-application-error",
    );
    await expect(errorMessageElement).toBeVisible();
    await expect(errorMessageElement).toContainText(
      CLIENT_DETAILS_ERROR.HAS_PREV_APPLICATION_NOT_SELECTED,
    );
  });
  test("continues to home address page when yes is selected and the optional reference is left empty", async ({
    page,
  }) => {
    await page.goto("/apply/client-details/has-prev-application");
    const prevApplicationStatusForm = page.getByTestId(
      "has-prev-application-form",
    );
    const errorSummary = page.getByRole("alert");
    await expect(errorSummary).not.toBeVisible();

    const yesRadio = prevApplicationStatusForm.getByLabel(copy("common.yes"));
    const continueButton = prevApplicationStatusForm.getByRole("button");

    await yesRadio.click();
    await continueButton.click();

    await expect(page).toHaveURL(/apply\/client-details\/home-address/);
    await expect(errorSummary).not.toBeVisible();
  });
  test("renders error message and summary when reference provided exceeds max character length", async ({
    page,
  }) => {
    const referenceTooLongMessage = copy(
      "forms.clientDetails.errors.APPLICATION_REFERENCE_EXCEEDS_MAX_CHARACTER_LENGTH",
      { max: MAX_APP_REF_LENGTH },
    );
    await page.goto("/apply/client-details/has-prev-application");
    const prevApplicationStatusForm = await page.getByTestId(
      "has-prev-application-form",
    );
    const errorSummary = await page.getByRole("alert");
    await expect(errorSummary).not.toBeVisible();

    const yesRadio = prevApplicationStatusForm.getByLabel(copy("common.yes"));
    const continueButton = prevApplicationStatusForm.getByRole("button");

    await yesRadio.click();
    const prevApplicationRefInput = prevApplicationStatusForm.getByLabel(
      copy(`${PREV_APPLICATION}.referenceLabel`),
    );

    await expect(prevApplicationRefInput).toHaveAttribute("maxlength", "11");
    await prevApplicationRefInput.fill("a".repeat(12));
    await expect(prevApplicationRefInput).toHaveValue("a".repeat(11));

    await prevApplicationRefInput.evaluate((input) =>
      input.removeAttribute("maxlength"),
    );

    await prevApplicationRefInput.fill("a".repeat(12));
    await continueButton.click();
    await page.waitForLoadState("domcontentloaded");

    await expect(errorSummary).toBeVisible();
    await expect(errorSummary).toContainText(copy("common.errorSummaryTitle"));
    await expect(errorSummary).toContainText(referenceTooLongMessage);

    const errorMessageElement = prevApplicationStatusForm.locator(
      "#prev-laa-reference-input-error",
    );
    await expect(errorMessageElement).toBeVisible();
    await expect(errorMessageElement).toContainText(referenceTooLongMessage);
  });
});
