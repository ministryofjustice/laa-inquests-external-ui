import { test, expect } from "../../fixtures/index.js";
import {
  copy,
  errorTitlePrefix,
  pageTitle,
} from "#tests/playwright/utils/copy.js";

const COUNSEL_PAY = "pages.claim.counselPayConfirmation";

test.describe("Claim - counsel pay confirmation", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/claim/counsel-pay-confirmation");
  });

  test("renders back link to counsel number", async ({
    page,
    checkAccessibility,
  }) => {
    const backLink = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });

    await expect(backLink).toBeVisible();
    await expect(backLink).toHaveAttribute("href", "/claim/counsel-number");

    await checkAccessibility();
  });

  test("renders page heading", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${COUNSEL_PAY}.heading`),
      }),
    ).toBeVisible();
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await expect(page).toHaveTitle(pageTitle(copy(`${COUNSEL_PAY}.heading`)));
  });

  test("renders the warning text", async ({ page }) => {
    await expect(page.getByText(copy(`${COUNSEL_PAY}.warning`))).toBeVisible();
  });

  test("renders the confirmation checkbox", async ({ page }) => {
    const form = page.getByTestId("counsel-pay-confirmation-form");

    await expect(
      form.getByLabel(copy(`${COUNSEL_PAY}.confirmLabel`)),
    ).toBeVisible();
  });

  test("renders continue button", async ({ page }) => {
    const form = page.getByTestId("counsel-pay-confirmation-form");
    const continueButton = form.getByRole("button", {
      name: copy("common.continue"),
    });

    await expect(continueButton).toBeVisible();
    await expect(continueButton).toHaveAttribute("type", "submit");
  });

  test("shows validation error when submitted without ticking the checkbox", async ({
    page,
    checkAccessibility,
  }) => {
    const form = page.getByTestId("counsel-pay-confirmation-form");

    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/counsel-pay-confirmation");
    const expectedError = copy(
      "forms.counselPayConfirmation.errors.MISSING_CONFIRMATION",
    );
    const summaryLink = page.getByRole("link", { name: expectedError });
    await expect(summaryLink).toBeVisible();
    await expect(summaryLink).toHaveAttribute("href", "#counsel-bills-paid");
    await expect(page.locator("#counsel-bills-paid-error")).toContainText(
      expectedError,
    );
    await expect(page).toHaveTitle(errorTitlePrefix());
    await checkAccessibility();
  });

  test("continues to the last working date page when the checkbox is ticked", async ({
    page,
  }) => {
    const form = page.getByTestId("counsel-pay-confirmation-form");

    await form.getByLabel(copy(`${COUNSEL_PAY}.confirmLabel`)).check();
    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/last-working-date");
  });

  test("returns to check your answers when changing the confirmation", async ({
    page,
  }) => {
    await page.goto("/claim/counsel-pay-confirmation?from=check-your-answers");

    const form = page.getByTestId("counsel-pay-confirmation-form");

    await form.getByLabel(copy(`${COUNSEL_PAY}.confirmLabel`)).check();
    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/check-your-answers");
  });
});
