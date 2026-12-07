import { test, expect } from "../../fixtures/index.js";
import { copy, copyGroup, pageTitle } from "#tests/playwright/utils/copy.js";
import { validateCSRFToken } from "../../utils/govuk-validators.js";

const FUNDING = "pages.claim.fundingPostInquest";
const FUNDING_POST_INQUEST_ERROR = copyGroup("forms.fundingPostInquest.errors");

test.describe("Claim - funding post-inquest", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/claim/funding-post-inquest");
  });

  test("renders back link to inquest outcome", async ({
    page,
    checkAccessibility,
  }) => {
    const backLink = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });

    await expect(backLink).toBeVisible();
    await expect(backLink).toHaveAttribute("href", "/claim/inquest-outcome");

    await checkAccessibility();
  });

  test("renders page heading", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${FUNDING}.heading`),
      }),
    ).toBeVisible();
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await expect(page).toHaveTitle(pageTitle(copy(`${FUNDING}.heading`)));
  });

  test("renders the hint about selecting Don't know", async ({ page }) => {
    await expect(
      page
        .getByTestId("funding-post-inquest-form")
        .getByText(copy(`${FUNDING}.hint`)),
    ).toBeVisible();
  });

  test("renders all funding options", async ({ page }) => {
    const form = page.getByTestId("funding-post-inquest-form");

    await expect(form).toBeVisible();
    await expect(
      form.getByLabel(copy("common.yes"), { exact: true }),
    ).toBeVisible();
    await expect(
      form.getByLabel(copy("common.no"), { exact: true }),
    ).toBeVisible();
    await expect(
      form.getByLabel(copy("common.dontKnow"), { exact: true }),
    ).toBeVisible();
  });

  test("includes a csrf token in the form", async ({ page }) => {
    await validateCSRFToken(page.getByTestId("funding-post-inquest-form"));
  });

  test("renders continue button", async ({ page }) => {
    const form = page.getByTestId("funding-post-inquest-form");
    const continueButton = form.getByRole("button", {
      name: copy("common.continue"),
    });

    await expect(continueButton).toBeVisible();
    await expect(continueButton).toHaveAttribute("type", "submit");
  });

  test("shows validation error when submitted without a selection", async ({
    page,
  }) => {
    const form = page.getByTestId("funding-post-inquest-form");

    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/funding-post-inquest");
    await expect(
      page.getByRole("link", {
        name: FUNDING_POST_INQUEST_ERROR.MISSING_SELECTION,
      }),
    ).toBeVisible();
  });

  test("skips to check your answers when No is selected", async ({ page }) => {
    const form = page.getByTestId("funding-post-inquest-form");

    await form.getByLabel(copy("common.no"), { exact: true }).check();
    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/check-your-answers");
  });

  test("continues to the recovery sub-flow when Yes is selected", async ({
    page,
  }) => {
    const form = page.getByTestId("funding-post-inquest-form");

    await form.getByLabel(copy("common.yes"), { exact: true }).check();
    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/inquest-outcome-recovery");
  });

  test("continues to the recovery sub-flow when Don't know is selected", async ({
    page,
  }) => {
    const form = page.getByTestId("funding-post-inquest-form");

    await form.getByLabel(copy("common.dontKnow"), { exact: true }).check();
    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/inquest-outcome-recovery");
  });

  test("keeps the previously selected option marked when returning", async ({
    page,
  }) => {
    const form = page.getByTestId("funding-post-inquest-form");

    await form.getByLabel(copy("common.yes"), { exact: true }).check();
    await form.getByRole("button", { name: copy("common.continue") }).click();
    await expect(page).toHaveURL("/claim/inquest-outcome-recovery");

    await page.goto("/claim/funding-post-inquest");

    await expect(
      page
        .getByTestId("funding-post-inquest-form")
        .getByLabel(copy("common.yes"), { exact: true }),
    ).toBeChecked();
  });
});
