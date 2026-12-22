import { test, expect } from "../../fixtures/index.js";
import {
  copy,
  copyGroup,
  escapeRegExp,
  pageTitle,
} from "#tests/playwright/utils/copy.js";
import { MAX_MONETARY_INPUT_LENGTH } from "#src/infrastructure/locales/constants.js";
import type { Page } from "@playwright/test";

const TOTAL_CLAIM_ERROR = copyGroup("forms.totalClaim.errors");

const TOTAL_COST = "pages.claim.totalCost";
const finalBillHeading = (): string => copy(`${TOTAL_COST}.finalBill.heading`);
const finalBillParagraph = (): string =>
  copy(`${TOTAL_COST}.finalBill.paragraph`);
const grossTotalInputLabel = (): string =>
  copy(`${TOTAL_COST}.finalBill.grossTotal.grossTotalInputLabel`);
const grossTotalInputHint = (): string =>
  copy(`${TOTAL_COST}.finalBill.grossTotal.grossTotalInputHint`);

const missingAmountError = TOTAL_CLAIM_ERROR.MISSING_FINAL_BILL_GROSS_TOTAL;
const invalidAmountError = TOTAL_CLAIM_ERROR.INVALID_FINAL_BILL_GROSS_TOTAL;

async function goToFinalBillTotalCost(page: Page): Promise<void> {
  await page.goto("/claim/type");
  await page
    .getByLabel(copy("pages.claim.claimType.options.FINAL_BILL"))
    .check();
  await page.getByRole("button", { name: copy("common.continue") }).click();
  await page.waitForURL("**/claim/total-cost");
}

test.describe("Claim - total cost (FINAL_BILL)", () => {
  test.beforeEach(async ({ page }) => {
    await goToFinalBillTotalCost(page);
  });

  test("renders the final bill layout", async ({
    page,
    checkAccessibility,
  }) => {
    await expect(
      page.getByRole("heading", { level: 1, name: finalBillHeading() }),
    ).toBeVisible();
    await expect(page.getByText(finalBillParagraph())).toBeVisible();

    const form = page.getByTestId("total-cost-form");
    await expect(form.getByLabel(grossTotalInputLabel())).toBeVisible();
    await expect(form.getByRole("textbox")).toHaveAccessibleName(
      new RegExp(`${escapeRegExp(copy("common.inPounds"))}$`),
    );
    await expect(page.getByText(grossTotalInputHint())).toBeVisible();

    const continueButton = form.getByRole("button", {
      name: copy("common.continue"),
    });
    await expect(continueButton).toBeVisible();
    await expect(continueButton).toHaveAttribute("type", "submit");

    await checkAccessibility();
  });

  test("does not render the POA cost inputs", async ({ page }) => {
    await expect(
      page.getByLabel(
        copy(
          `${TOTAL_COST}.poa.disbursement.costsAtZeroVat.zeroVatTotalInputLabel`,
        ),
      ),
    ).toHaveCount(0);
    await expect(
      page.getByLabel(
        copy(
          `${TOTAL_COST}.poa.disbursement.costsIncludingVatBeforeVat.netTotalInputLabel`,
        ),
      ),
    ).toHaveCount(0);
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await expect(page).toHaveTitle(pageTitle(finalBillHeading()));
  });

  test("back link points to /claim/type", async ({ page }) => {
    const backLink = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });
    await expect(backLink).toHaveAttribute("href", "/claim/type");
  });

  test("shows a validation error when no amount is entered", async ({
    page,
  }) => {
    await page
      .getByTestId("total-cost-form")
      .getByRole("button", { name: copy("common.continue") })
      .click();

    await expect(page).toHaveURL("/claim/total-cost");
    await expect(
      page.getByRole("link", { name: missingAmountError }),
    ).toBeVisible();
    await expect(page.locator("#gross-total-error")).toContainText(
      missingAmountError,
    );
  });
  test("rejects an amount longer than 35 characters", async ({ page }) => {
    await page.getByLabel(grossTotalInputLabel()).fill("1".repeat(36));
    await page.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/total-cost");
    await expect(page.locator("#gross-total-error")).toContainText(
      copy("forms.totalClaim.errors.FINAL_BILL_GROSS_TOTAL_TOO_LONG", {
        max: MAX_MONETARY_INPUT_LENGTH,
      }),
    );
  });

  test("shows a validation error when the amount is not a number", async ({
    page,
    checkAccessibility,
  }) => {
    await page.getByLabel(grossTotalInputLabel()).fill("abc");
    await page.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/total-cost");
    const summaryLink = page.getByRole("link", { name: invalidAmountError });
    await expect(summaryLink).toBeVisible();
    await expect(summaryLink).toHaveAttribute("href", "#gross-total");
    await expect(page.locator("#gross-total-error")).toContainText(
      invalidAmountError,
    );
    await checkAccessibility();
  });

  test("redirects to /claim/inquest-outcome when the amount is 0 (nil bill)", async ({
    page,
  }) => {
    await page.getByLabel(grossTotalInputLabel()).fill("0");
    await page.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/inquest-outcome");
  });

  test("redirects to /claim/inquest-outcome when the amount is 0.00 (nil bill)", async ({
    page,
  }) => {
    await page.getByLabel(grossTotalInputLabel()).fill("0.00");
    await page.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/inquest-outcome");
  });

  test("redirects to /claim/final-bill-template when the amount is greater than 0", async ({
    page,
  }) => {
    await page.getByLabel(grossTotalInputLabel()).fill("1250.50");
    await page.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/final-bill-template");
  });
});
