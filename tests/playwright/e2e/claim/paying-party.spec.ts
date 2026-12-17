import { test, expect } from "../../fixtures/index.js";
import { copy, pageTitle } from "#tests/playwright/utils/copy.js";

const PAYING_PARTY = "pages.claim.payingParty";
import { validateCSRFToken } from "../../utils/govuk-validators.js";

test.describe("Claim - paying party", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/claim/paying-party");
  });

  test("renders back link to recovery costs when the recovery cost was made", async ({
    page,
    checkAccessibility,
    authorizeStep,
  }) => {
    await page.goto("/claim/inquest-outcome-recovery");
    const recoveryForm = page.getByTestId("inquest-outcome-recovery-form");
    await recoveryForm.getByLabel(copy("common.yes"), { exact: true }).check();
    await recoveryForm
      .getByRole("button", { name: copy("common.continue") })
      .click();
    await authorizeStep("/claim/paying-party");
    await page.goto("/claim/paying-party");

    const backLink = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });

    await expect(backLink).toBeVisible();
    await expect(backLink).toHaveAttribute("href", "/claim/recovery-costs");

    await checkAccessibility();
  });

  test("renders back link to pre-certificate costs when the recovery cost was not made", async ({
    page,
    authorizeStep,
  }) => {
    await page.goto("/claim/inquest-outcome-recovery");
    const recoveryForm = page.getByTestId("inquest-outcome-recovery-form");
    await recoveryForm.getByLabel(copy("common.no"), { exact: true }).check();
    await recoveryForm
      .getByRole("button", { name: copy("common.continue") })
      .click();
    await authorizeStep("/claim/paying-party");
    await page.goto("/claim/paying-party");

    const backLink = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });

    await expect(backLink).toBeVisible();
    await expect(backLink).toHaveAttribute("href", "/claim/pre-cert-costs");
  });

  test("renders page heading", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${PAYING_PARTY}.heading`),
      }),
    ).toBeVisible();
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await expect(page).toHaveTitle(pageTitle(copy(`${PAYING_PARTY}.heading`)));
  });

  test("renders the paying party input", async ({ page }) => {
    const form = page.getByTestId("paying-party-form");

    await expect(form.locator("#paying-party")).toBeVisible();
    await expect(form.getByText(copy(`${PAYING_PARTY}.hint`))).toBeVisible();
  });

  test("includes a csrf token in the form", async ({ page }) => {
    await validateCSRFToken(page.getByTestId("paying-party-form"));
  });

  test("shows validation error when submitted with empty paying party", async ({
    page,
  }) => {
    const form = page.getByTestId("paying-party-form");

    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page.locator(".govuk-error-summary")).toContainText(
      copy("forms.payingParty.errors.MISSING_PAYING_PARTY"),
    );
  });

  test("renders continue button", async ({ page }) => {
    const form = page.getByTestId("paying-party-form");
    const continueButton = form.getByRole("button", {
      name: copy("common.continue"),
    });

    await expect(continueButton).toBeVisible();
    await expect(continueButton).toHaveAttribute("type", "submit");
  });

  test("saves the entered value and continues to check your answers", async ({
    page,
  }) => {
    const form = page.getByTestId("paying-party-form");

    await form.locator("#paying-party").fill("Acme Ltd");
    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/check-your-answers");

    await page.goto("/claim/paying-party");
    await expect(
      page.getByTestId("paying-party-form").locator("#paying-party"),
    ).toHaveValue("Acme Ltd");
  });
});
