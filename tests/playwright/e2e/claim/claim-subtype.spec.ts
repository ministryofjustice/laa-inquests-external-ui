import { test, expect } from "../../fixtures/index.js";
import {
  copy,
  errorTitlePrefix,
  pageTitle,
} from "#tests/playwright/utils/copy.js";

const CLAIM_SUBTYPE = "pages.claim.claimType.claimSubtype";
const MISSING_CLAIM_SUBTYPE = "forms.claimType.errors.MISSING_CLAIM_SUBTYPE";
const option = (code: string): string =>
  copy(`${CLAIM_SUBTYPE}.options.${code}`);

test.describe("Claim - claim subtype", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/claim/subtype");
  });

  test("renders back link to claim type", async ({
    page,
    checkAccessibility,
  }) => {
    const backLink = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });

    await expect(backLink).toBeVisible();
    await expect(backLink).toHaveAttribute("href", "/claim/type");
    await checkAccessibility();
  });

  test("renders page heading", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${CLAIM_SUBTYPE}.heading`),
      }),
    ).toBeVisible();
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await expect(page).toHaveTitle(pageTitle(copy(`${CLAIM_SUBTYPE}.heading`)));
  });

  test("renders the three claim subtype options", async ({ page }) => {
    const form = page.getByTestId("claim-subtype-form");

    await expect(form).toBeVisible();
    await expect(form.getByLabel(option("PROFIT_COST"))).toBeVisible();
    await expect(form.getByLabel(option("EXPERT_COST"))).toBeVisible();
    await expect(
      form.getByLabel(option("NON_EXPERT_DISBURSEMENT")),
    ).toBeVisible();
  });

  test("renders continue button", async ({ page }) => {
    const form = page.getByTestId("claim-subtype-form");
    const continueButton = form.getByRole("button", {
      name: copy("common.continue"),
    });

    await expect(continueButton).toBeVisible();
    await expect(continueButton).toHaveAttribute("type", "submit");
  });

  test("shows validation error when submitted without a selection", async ({
    page,
  }) => {
    const form = page.getByTestId("claim-subtype-form");

    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/subtype");
    await expect(
      page.getByRole("link", {
        name: copy(MISSING_CLAIM_SUBTYPE),
      }),
    ).toBeVisible();
    await expect(page).toHaveTitle(errorTitlePrefix());
    await expect(
      page.getByText(`${copy("common.error")}: ${copy(MISSING_CLAIM_SUBTYPE)}`),
    ).toBeVisible();
  });

  test("redirects to total cost page when an option is selected", async ({
    page,
  }) => {
    const form = page.getByTestId("claim-subtype-form");

    await form.getByLabel(option("PROFIT_COST")).check();
    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/total-cost");
  });

  test("keeps the previously selected option marked when returning", async ({
    page,
  }) => {
    const form = page.getByTestId("claim-subtype-form");

    await form.getByLabel(option("EXPERT_COST")).check();
    await form.getByRole("button", { name: copy("common.continue") }).click();
    await expect(page).toHaveURL("/claim/total-cost");

    await page.goto("/claim/subtype");

    await expect(
      page.getByTestId("claim-subtype-form").getByLabel(option("EXPERT_COST")),
    ).toBeChecked();
  });
});
