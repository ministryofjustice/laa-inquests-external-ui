import { test, expect } from "../../fixtures/index.js";
import {
  copy,
  errorTitlePrefix,
  pageTitle,
} from "#tests/playwright/utils/copy.js";

const NUMBER_OF_COUNSEL = "pages.claim.numberOfCounsel";
const option = (code: string): string =>
  copy(`${NUMBER_OF_COUNSEL}.options.${code}`);

test.describe("Claim - number of counsel", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/claim/number-of-counsel");
  });

  test("renders back link to evidence", async ({
    page,
    checkAccessibility,
  }) => {
    const backLink = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });

    await expect(backLink).toBeVisible();
    await expect(backLink).toHaveAttribute("href", "/claim/upload-evidence");

    await checkAccessibility();
  });

  test("renders page heading", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${NUMBER_OF_COUNSEL}.heading`),
      }),
    ).toBeVisible();
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await expect(page).toHaveTitle(
      pageTitle(copy(`${NUMBER_OF_COUNSEL}.heading`)),
    );
  });

  test("renders all number of counsel options", async ({ page }) => {
    const form = page.getByTestId("number-of-counsel-form");

    await expect(form).toBeVisible();
    await expect(form.getByLabel(option("0"), { exact: true })).toBeVisible();
    await expect(form.getByLabel(option("1"), { exact: true })).toBeVisible();
    await expect(form.getByLabel(option("2"), { exact: true })).toBeVisible();
    await expect(form.getByLabel(option("3"), { exact: true })).toBeVisible();
    await expect(form.getByLabel(option("4"), { exact: true })).toBeVisible();
    await expect(form.getByLabel(option("5"), { exact: true })).toBeVisible();
    await expect(
      form.getByLabel(option("6_OR_MORE"), { exact: true }),
    ).toBeVisible();
  });

  test("renders continue button", async ({ page }) => {
    const form = page.getByTestId("number-of-counsel-form");
    const continueButton = form.getByRole("button", {
      name: copy("common.continue"),
    });

    await expect(continueButton).toBeVisible();
    await expect(continueButton).toHaveAttribute("type", "submit");
  });

  test("shows validation error when submitted without a selection", async ({
    page,
  }) => {
    const form = page.getByTestId("number-of-counsel-form");

    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/number-of-counsel");
    await expect(
      page.getByRole("link", {
        name: copy("forms.numberOfCounsel.errors.MISSING_NUMBER_OF_COUNSEL"),
      }),
    ).toBeVisible();
    await expect(page).toHaveTitle(errorTitlePrefix());
  });

  test("continues to last working date page when 0 counsel is selected", async ({
    page,
  }) => {
    const form = page.getByTestId("number-of-counsel-form");

    await form.getByLabel(option("0"), { exact: true }).check();
    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/last-working-date");

    const backLink = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });
    await expect(backLink).toHaveAttribute("href", "/claim/number-of-counsel");
  });

  test("continues to pay confirmation page when more than 0 counsel is selected", async ({
    page,
  }) => {
    const form = page.getByTestId("number-of-counsel-form");

    await form.getByLabel(option("2"), { exact: true }).check();
    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/counsel-pay-confirmation");
  });

  test("keeps the previously selected option marked when returning", async ({
    page,
  }) => {
    const form = page.getByTestId("number-of-counsel-form");

    await form.getByLabel(option("2"), { exact: true }).check();
    await form.getByRole("button", { name: copy("common.continue") }).click();
    await expect(page).toHaveURL("/claim/counsel-pay-confirmation");

    await page.goto("/claim/number-of-counsel");

    await expect(
      page
        .getByTestId("number-of-counsel-form")
        .getByLabel(option("2"), { exact: true }),
    ).toBeChecked();
  });

  test("routes to the pay confirmation page when changing from zero to a non-zero value via check your answers", async ({
    page,
  }) => {
    const form = page.getByTestId("number-of-counsel-form");

    await form.getByLabel(option("0"), { exact: true }).check();
    await form.getByRole("button", { name: copy("common.continue") }).click();
    await expect(page).toHaveURL("/claim/last-working-date");

    await page.goto("/claim/number-of-counsel?from=check-your-answers");

    const changeForm = page.getByTestId("number-of-counsel-form");
    await changeForm.getByLabel(option("2"), { exact: true }).check();
    await changeForm
      .getByRole("button", { name: copy("common.continue") })
      .click();

    await expect(page).toHaveURL("/claim/counsel-pay-confirmation");
  });

  test("returns to check your answers when changing to 0 counsel via check your answers", async ({
    page,
  }) => {
    const form = page.getByTestId("number-of-counsel-form");

    await form.getByLabel(option("2"), { exact: true }).check();
    await form.getByRole("button", { name: copy("common.continue") }).click();
    await expect(page).toHaveURL("/claim/counsel-pay-confirmation");

    await page.goto("/claim/number-of-counsel?from=check-your-answers");

    const changeForm = page.getByTestId("number-of-counsel-form");
    await changeForm.getByLabel(option("0"), { exact: true }).check();
    await changeForm
      .getByRole("button", { name: copy("common.continue") })
      .click();

    await expect(page).toHaveURL("/claim/check-your-answers");
  });
});
