import { test, expect } from "../../fixtures/index.js";
import {
  copy,
  errorTitlePrefix,
  pageTitle,
} from "#tests/playwright/utils/copy.js";

const CLAIM_TYPE = "pages.claim.claimType";
const MISSING_CLAIM_TYPE = "forms.claimType.errors.MISSING_CLAIM_TYPE";
const poaLabel = (): string => copy(`${CLAIM_TYPE}.options.PAYMENT_ON_ACCOUNT`);
const finalBillLabel = (): string => copy(`${CLAIM_TYPE}.options.FINAL_BILL`);

test.describe("Claim - claim type", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/claim/type");
  });

  test("renders back link to case search results", async ({
    page,
    checkAccessibility,
  }) => {
    const backLink = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });

    await expect(backLink).toBeVisible();
    await expect(backLink).toHaveAttribute("href", "/claim/results");

    await checkAccessibility();
  });

  test("renders page heading", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${CLAIM_TYPE}.heading`),
      }),
    ).toBeVisible();
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await expect(page).toHaveTitle(pageTitle(copy(`${CLAIM_TYPE}.heading`)));
  });

  test("renders the two in-scope claim type options", async ({ page }) => {
    const form = page.getByTestId("claim-type-form");

    await expect(form).toBeVisible();
    await expect(form.getByLabel(poaLabel())).toBeVisible();
    await expect(
      form.getByLabel(copy(`${CLAIM_TYPE}.options.NIL_BILL`)),
    ).toHaveCount(0);
    await expect(form.getByLabel(finalBillLabel())).toBeVisible();
  });

  test("renders continue button", async ({ page }) => {
    const form = page.getByTestId("claim-type-form");
    const continueButton = form.getByRole("button", {
      name: copy("common.continue"),
    });

    await expect(continueButton).toBeVisible();
    await expect(continueButton).toHaveAttribute("type", "submit");
  });

  test("shows validation error when submitted without a selection", async ({
    page,
  }) => {
    const form = page.getByTestId("claim-type-form");

    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/type");
    await expect(
      page.getByRole("link", {
        name: copy(MISSING_CLAIM_TYPE),
      }),
    ).toBeVisible();
    await expect(page).toHaveTitle(errorTitlePrefix());
    await expect(
      page.getByText(`${copy("common.error")}: ${copy(MISSING_CLAIM_TYPE)}`),
    ).toBeVisible();
  });

  test("redirects to subtype page when Payment on account is selected", async ({
    page,
  }) => {
    const form = page.getByTestId("claim-type-form");

    await form.getByLabel(poaLabel()).check();
    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/subtype");
  });

  test("redirects to the total cost page when Final bill is selected", async ({
    page,
  }) => {
    const form = page.getByTestId("claim-type-form");

    await form.getByLabel(finalBillLabel()).check();
    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/total-cost");
  });

  test("keeps the previously selected option marked when returning", async ({
    page,
  }) => {
    const form = page.getByTestId("claim-type-form");

    await form.getByLabel(finalBillLabel()).check();
    await form.getByRole("button", { name: copy("common.continue") }).click();
    await expect(page).toHaveURL("/claim/total-cost");

    await page.goto("/claim/type");

    await expect(
      page.getByTestId("claim-type-form").getByLabel(finalBillLabel()),
    ).toBeChecked();
  });
});
