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
const DISBURSEMENT = `${TOTAL_COST}.poa.disbursement`;
const PROFIT_COST = `${TOTAL_COST}.poa.profitCost`;
const zeroVatLabel = (): string =>
  copy(`${DISBURSEMENT}.costsAtZeroVat.zeroVatTotalInputLabel`);
const netTotalLabel = (): string =>
  copy(`${DISBURSEMENT}.costsIncludingVatBeforeVat.netTotalInputLabel`);
const grossTotalLabel = (): string =>
  copy(`${DISBURSEMENT}.grossTotalIncludingVat.grossTotalInputLabel`);
const profitZeroVatLabel = (): string =>
  copy(`${PROFIT_COST}.clientIneligibleForVat.zeroVatTotalInputLabel`);
const profitNetTotalLabel = (): string =>
  copy(`${PROFIT_COST}.clientEligibleForVat.netTotalInputLabel`);
const profitGrossTotalLabel = (): string =>
  copy(`${PROFIT_COST}.clientEligibleForVat.grossTotalInputLabel`);
const poaLabel = (): string =>
  copy("pages.claim.claimType.options.PAYMENT_ON_ACCOUNT");
const subtype = (code: string): string =>
  copy(`pages.claim.claimSubtype.options.${code}`);

async function goToPoaTotalCost(
  page: Page,
  subtypeCode: string,
): Promise<void> {
  await page.goto("/claim/type");
  await page.getByLabel(poaLabel()).check();
  await page.getByRole("button", { name: copy("common.continue") }).click();
  await page.waitForURL("**/claim/subtype");
  await page.getByLabel(subtype(subtypeCode)).check();
  await page.getByRole("button", { name: copy("common.continue") }).click();
  await page.waitForURL("**/claim/total-cost");
}

test.describe("Claim - total cost", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/claim/total-cost");
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await expect(page).toHaveTitle(pageTitle(copy(`${DISBURSEMENT}.heading`)));
  });

  for (const subtypeCode of ["EXPERT_COST", "NON_EXPERT_DISBURSEMENT"]) {
    test(`renders the disbursements layout for a ${subtypeCode} POA`, async ({
      page,
      checkAccessibility,
    }) => {
      await goToPoaTotalCost(page, subtypeCode);

      await expect(
        page.getByRole("heading", {
          level: 1,
          name: copy(`${DISBURSEMENT}.heading`),
        }),
      ).toBeVisible();
      await expect(page).toHaveTitle(
        pageTitle(copy(`${DISBURSEMENT}.heading`)),
      );
      await expect(
        page.getByText(copy(`${DISBURSEMENT}.paragraph`)),
      ).toBeVisible();

      const steps = [
        { key: "costsAtZeroVat", label: zeroVatLabel() },
        { key: "costsIncludingVatBeforeVat", label: netTotalLabel() },
        { key: "grossTotalIncludingVat", label: grossTotalLabel() },
      ];
      for (const { key, label } of steps) {
        const group = page.getByRole("group", {
          name: copy(`${DISBURSEMENT}.${key}.subheading`),
        });
        await expect(
          group.getByText(copy(`${DISBURSEMENT}.${key}.paragraph`)),
        ).toBeVisible();
        await expect(group.getByLabel(label)).toBeVisible();
      }

      await checkAccessibility();
    });
  }

  test("renders the profit costs layout for a PROFIT_COST POA", async ({
    page,
    checkAccessibility,
  }) => {
    await goToPoaTotalCost(page, "PROFIT_COST");

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${PROFIT_COST}.heading`),
      }),
    ).toBeVisible();
    await expect(page).toHaveTitle(pageTitle(copy(`${PROFIT_COST}.heading`)));
    await expect(
      page.getByText(copy(`${PROFIT_COST}.paragraph`)),
    ).toBeVisible();

    const eligibleGroup = page.getByRole("group", {
      name: copy(`${PROFIT_COST}.clientEligibleForVat.subheading`),
    });
    await expect(
      eligibleGroup.getByText(
        copy(`${PROFIT_COST}.clientEligibleForVat.paragraph`),
      ),
    ).toBeVisible();
    await expect(eligibleGroup.getByLabel(profitNetTotalLabel())).toBeVisible();
    await expect(
      eligibleGroup.getByText(
        copy(`${PROFIT_COST}.clientEligibleForVat.netTotalInputHint`),
      ),
    ).toBeVisible();
    await expect(
      eligibleGroup.getByLabel(profitGrossTotalLabel()),
    ).toBeVisible();
    await expect(
      eligibleGroup.getByText(
        copy(`${PROFIT_COST}.clientEligibleForVat.grossTotalInputHint`),
      ),
    ).toBeVisible();

    const ineligibleGroup = page.getByRole("group", {
      name: copy(`${PROFIT_COST}.clientIneligibleForVat.subheading`),
    });
    await expect(
      ineligibleGroup.getByText(
        copy(`${PROFIT_COST}.clientIneligibleForVat.paragraph`),
      ),
    ).toBeVisible();
    await expect(
      ineligibleGroup.getByLabel(profitZeroVatLabel()),
    ).toBeVisible();

    await checkAccessibility();
  });

  test("renders continue button", async ({ page }) => {
    const form = page.getByTestId("total-cost-form");
    const continueButton = form.getByRole("button", {
      name: copy("common.continue"),
    });

    await expect(continueButton).toBeVisible();
    await expect(continueButton).toHaveAttribute("type", "submit");
  });

  test("renders total cost input fields", async ({ page }) => {
    await expect(page.getByLabel(zeroVatLabel())).toBeVisible();
    await expect(page.getByLabel(netTotalLabel())).toBeVisible();
    await expect(page.getByLabel(grossTotalLabel())).toBeVisible();
  });

  test("announces the currency in the accessible name of every money input", async ({
    page,
  }) => {
    const inputs = page.getByTestId("total-cost-form").getByRole("textbox");

    await expect(inputs).toHaveCount(3);
    for (const input of await inputs.all()) {
      await expect(input).toHaveAccessibleName(
        new RegExp(`${escapeRegExp(copy("common.inPounds"))}$`),
      );
    }
  });

  test("back link points to /claim/subtype when POA was selected", async ({
    page,
  }) => {
    await page.goto("/claim/type");
    await page.getByLabel(poaLabel()).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/subtype");
    await page.getByLabel(subtype("EXPERT_COST")).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/total-cost");

    const backLink = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });
    await expect(backLink).toHaveAttribute("href", "/claim/subtype");
  });

  test("back link points to /claim/type when the total cost page is opened without a POA claim in session", async ({
    page,
  }) => {
    const backLink = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });
    await expect(backLink).toHaveAttribute("href", "/claim/type");
  });

  test("shows validation error and does not progress when no values are entered for non-profit POA", async ({
    page,
  }) => {
    await page.goto("/claim/type");
    await page.getByLabel(poaLabel()).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/subtype");
    await page.getByLabel(subtype("EXPERT_COST")).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/total-cost");

    await page
      .getByTestId("total-cost-form")
      .getByRole("button", { name: copy("common.continue") })
      .click();

    await expect(page).toHaveURL("/claim/total-cost");
    await expect(
      page.getByText(copy("common.errorSummaryTitle")),
    ).toBeVisible();
    await expect(
      page.getByRole("link", {
        name: TOTAL_CLAIM_ERROR.MISSING_TOTAL_CLAIM_COST,
      }),
    ).toBeVisible();
    await expect(page.locator("#zero-vat-total-error")).toContainText(
      TOTAL_CLAIM_ERROR.MISSING_TOTAL_CLAIM_COST,
    );
  });
  test("rejects a 0% VAT total longer than 35 characters", async ({ page }) => {
    await page.goto("/claim/type");
    await page.getByLabel(poaLabel()).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.getByLabel(subtype("EXPERT_COST")).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();

    await page.getByLabel(zeroVatLabel()).fill("1".repeat(36));
    await page.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/total-cost");
    await expect(page.locator("#zero-vat-total-error")).toContainText(
      copy("forms.totalClaim.errors.ZERO_VAT_TOTAL_TOO_LONG", {
        max: MAX_MONETARY_INPUT_LENGTH,
      }),
    );
  });

  test("shows an error when the 0% VAT total is not a valid amount", async ({
    page,
    checkAccessibility,
  }) => {
    await page.getByLabel(zeroVatLabel()).fill("not an amount");
    await page
      .getByTestId("total-cost-form")
      .getByRole("button", { name: copy("common.continue") })
      .click();

    const expectedError = TOTAL_CLAIM_ERROR.INVALID_ZERO_VAT_TOTAL;
    const summaryLink = page.getByRole("link", { name: expectedError });
    await expect(page).toHaveURL("/claim/total-cost");
    await expect(summaryLink).toBeVisible();
    await expect(summaryLink).toHaveAttribute("href", "#zero-vat-total");
    await expect(page.locator("#zero-vat-total-error")).toContainText(
      expectedError,
    );
    await checkAccessibility();
  });

  test("rejects a net total longer than 35 characters", async ({ page }) => {
    await page.goto("/claim/type");
    await page.getByLabel(poaLabel()).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.getByLabel(subtype("EXPERT_COST")).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();

    await page.getByLabel(netTotalLabel()).fill("0".repeat(36));
    await page.getByLabel(grossTotalLabel()).fill("1");

    await page.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/total-cost");
    await expect(page.locator("#net-total-error")).toContainText(
      copy("forms.totalClaim.errors.NET_TOTAL_TOO_LONG", {
        max: MAX_MONETARY_INPUT_LENGTH,
      }),
    );
  });

  test("shows validation error when net total is entered without gross total", async ({
    page,
  }) => {
    await page.getByLabel(netTotalLabel()).fill("100");

    await page.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/total-cost");
    await expect(
      page.getByRole("link", {
        name: TOTAL_CLAIM_ERROR.MISSING_GROSS_TOTAL_WHEN_NET_ENTERED,
      }),
    ).toBeVisible();
    await expect(page.locator("#gross-total-error")).toContainText(
      TOTAL_CLAIM_ERROR.MISSING_GROSS_TOTAL_WHEN_NET_ENTERED,
    );
  });

  test("shows an error when the net total is not a valid amount", async ({
    page,
    checkAccessibility,
  }) => {
    await page.getByLabel(netTotalLabel()).fill("not an amount");
    await page.getByLabel(grossTotalLabel()).fill("145.87");
    await page
      .getByTestId("total-cost-form")
      .getByRole("button", { name: copy("common.continue") })
      .click();

    const expectedError = TOTAL_CLAIM_ERROR.INVALID_NET_TOTAL;
    const summaryLink = page.getByRole("link", { name: expectedError });
    await expect(page).toHaveURL("/claim/total-cost");
    await expect(summaryLink).toBeVisible();
    await expect(summaryLink).toHaveAttribute("href", "#net-total");
    await expect(page.locator("#net-total-error")).toContainText(expectedError);
    await checkAccessibility();
  });

  test("rejects a gross total longer than 35 characters", async ({ page }) => {
    await page.goto("/claim/type");
    await page.getByLabel(poaLabel()).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.getByLabel(subtype("EXPERT_COST")).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();

    await page.getByLabel(netTotalLabel()).fill("1");
    await page.getByLabel(grossTotalLabel()).fill("9".repeat(36));

    await page.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/total-cost");
    await expect(page.locator("#gross-total-error")).toContainText(
      copy("forms.totalClaim.errors.GROSS_TOTAL_TOO_LONG", {
        max: MAX_MONETARY_INPUT_LENGTH,
      }),
    );
  });

  test("shows an error when the gross total is not a valid amount", async ({
    page,
    checkAccessibility,
  }) => {
    await page.getByLabel(netTotalLabel()).fill("100");
    await page.getByLabel(grossTotalLabel()).fill("not an amount");
    await page
      .getByTestId("total-cost-form")
      .getByRole("button", { name: copy("common.continue") })
      .click();

    const expectedError = TOTAL_CLAIM_ERROR.INVALID_GROSS_TOTAL;
    const summaryLink = page.getByRole("link", { name: expectedError });
    await expect(page).toHaveURL("/claim/total-cost");
    await expect(summaryLink).toBeVisible();
    await expect(summaryLink).toHaveAttribute("href", "#gross-total");
    await expect(page.locator("#gross-total-error")).toContainText(
      expectedError,
    );
    await checkAccessibility();
  });

  test("shows validation error when net total is higher than gross total", async ({
    page,
  }) => {
    await page.getByLabel(netTotalLabel()).fill("100");
    await page.getByLabel(grossTotalLabel()).fill("99.99");

    await page.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/total-cost");
    await expect(
      page.getByRole("link", {
        name: TOTAL_CLAIM_ERROR.NET_TOTAL_HIGHER_THAN_GROSS_TOTAL,
      }),
    ).toBeVisible();
    await expect(page.locator("#net-total-error")).toContainText(
      TOTAL_CLAIM_ERROR.NET_TOTAL_HIGHER_THAN_GROSS_TOTAL,
    );
  });

  test("shows validation error when profit cost claim has both 0% and 20% VAT entered", async ({
    page,
    checkAccessibility,
  }) => {
    await goToPoaTotalCost(page, "PROFIT_COST");

    await page.getByLabel(profitZeroVatLabel()).fill("150");
    await page.getByLabel(profitNetTotalLabel()).fill("200");
    await page.getByLabel(profitGrossTotalLabel()).fill("440");

    await page.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/total-cost");
    const summaryLink = page.getByRole("link", {
      name: TOTAL_CLAIM_ERROR.PROFIT_COST_MIXED_VAT,
    });
    await expect(summaryLink).toBeVisible();
    await expect(summaryLink).toHaveAttribute("href", "#zero-vat-total");
    await expect(page.locator("#zero-vat-total-error")).toContainText(
      TOTAL_CLAIM_ERROR.PROFIT_COST_MIXED_VAT,
    );
    await checkAccessibility();
  });

  test("allows all three fields for non-profit POA", async ({ page }) => {
    await page.goto("/claim/type");
    await page.getByLabel(poaLabel()).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/subtype");
    await page.getByLabel(subtype("EXPERT_COST")).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/total-cost");

    await page.getByLabel(zeroVatLabel()).fill("100.00");
    await page.getByLabel(netTotalLabel()).fill("200.00");
    await page.getByLabel(grossTotalLabel()).fill("340.00");

    await page.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/evidence");
  });

  test("allows 0% VAT field only for non-profit POA", async ({ page }) => {
    await page.goto("/claim/type");
    await page.getByLabel(poaLabel()).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/subtype");
    await page.getByLabel(subtype("EXPERT_COST")).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/total-cost");

    await page.getByLabel(zeroVatLabel()).fill("150.00");

    await page.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/evidence");
  });

  test("redirects to /claim/evidence when valid values are submitted", async ({
    page,
  }) => {
    await page.getByLabel(zeroVatLabel()).fill("100");
    await page.getByLabel(netTotalLabel()).fill("250.25");
    await page.getByLabel(grossTotalLabel()).fill("400.30");

    await page.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/evidence");
  });
});
