import { test, expect } from "../../fixtures/index.js";
import {
  copy,
  copyGroup,
  escapeRegExp,
  pageTitle,
} from "#tests/playwright/utils/copy.js";

import { MAX_MONETARY_INPUT_LENGTH } from "#src/infrastructure/locales/constants.js";
const TOTAL_CLAIM_ERROR = copyGroup("forms.totalClaim.errors");

const TOTAL_COST = "pages.claim.totalCost";
const VAT_ELIGIBLE = `${TOTAL_COST}.poa.clientEligibleForVat`;
const VAT_INELIGIBLE = `${TOTAL_COST}.poa.clientIneligibleForVat`;
const zeroVatLabel = (): string =>
  copy(`${VAT_INELIGIBLE}.zeroVatTotalInputLabel`);
const netTotalLabel = (): string => copy(`${VAT_ELIGIBLE}.netTotalInputLabel`);
const grossTotalLabel = (): string =>
  copy(`${VAT_ELIGIBLE}.grossTotalInputLabel`);
const poaLabel = (): string =>
  copy("pages.claim.claimType.options.PAYMENT_ON_ACCOUNT");
const subtype = (code: string): string =>
  copy(`pages.claim.claimSubtype.options.${code}`);

test.describe("Claim - total cost", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/claim/total-cost");
  });

  test("renders the default page heading", async ({
    page,
    checkAccessibility,
  }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${TOTAL_COST}.defaultHeading`),
      }),
    ).toBeVisible();

    await checkAccessibility();
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await expect(page).toHaveTitle(
      pageTitle(copy(`${TOTAL_COST}.defaultHeading`)),
    );
  });

  test("renders the profit costs heading for a profit cost POA", async ({
    page,
    checkAccessibility,
  }) => {
    await page.goto("/claim/type");
    await page.getByLabel(poaLabel()).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/subtype");
    await page.getByLabel(subtype("PROFIT_COST")).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/total-cost");

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${TOTAL_COST}.poa.heading`),
      }),
    ).toBeVisible();
    await expect(page).toHaveTitle(pageTitle(copy(`${TOTAL_COST}.poa.heading`)));

    await checkAccessibility();
  });

  test("renders the default heading for a non-profit cost POA", async ({
    page,
  }) => {
    await page.goto("/claim/type");
    await page.getByLabel(poaLabel()).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/subtype");
    await page.getByLabel(subtype("EXPERT_COST")).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/total-cost");

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${TOTAL_COST}.defaultHeading`),
      }),
    ).toBeVisible();
  });

  test("renders the VAT sections with their paragraphs and hints", async ({
    page,
  }) => {
    await expect(
      page.getByText(copy(`${TOTAL_COST}.poa.paragraph`)),
    ).toBeVisible();

    const eligibleGroup = page.getByRole("group", {
      name: copy(`${VAT_ELIGIBLE}.subheading`),
    });
    const ineligibleGroup = page.getByRole("group", {
      name: copy(`${VAT_INELIGIBLE}.subheading`),
    });

    await expect(
      eligibleGroup.getByText(copy(`${VAT_ELIGIBLE}.paragraph`)),
    ).toBeVisible();
    await expect(eligibleGroup.getByLabel(netTotalLabel())).toBeVisible();
    await expect(
      eligibleGroup.getByText(copy(`${VAT_ELIGIBLE}.netTotalInputHint`)),
    ).toBeVisible();
    await expect(eligibleGroup.getByLabel(grossTotalLabel())).toBeVisible();
    await expect(
      eligibleGroup.getByText(copy(`${VAT_ELIGIBLE}.grossTotalInputHint`)),
    ).toBeVisible();

    await expect(
      ineligibleGroup.getByText(copy(`${VAT_INELIGIBLE}.paragraph`)),
    ).toBeVisible();
    await expect(ineligibleGroup.getByLabel(zeroVatLabel())).toBeVisible();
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
  }) => {
    await page.goto("/claim/type");
    await page.getByLabel(poaLabel()).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/subtype");
    await page.getByLabel(subtype("PROFIT_COST")).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/total-cost");

    await page.getByLabel(zeroVatLabel()).fill("150");
    await page.getByLabel(netTotalLabel()).fill("200");
    await page.getByLabel(grossTotalLabel()).fill("440");

    await page.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/total-cost");
    await expect(
      page.getByRole("link", {
        name: TOTAL_CLAIM_ERROR.PROFIT_COST_MIXED_VAT,
      }),
    ).toBeVisible();
    await expect(page.locator("#zero-vat-total-error")).toContainText(
      TOTAL_CLAIM_ERROR.PROFIT_COST_MIXED_VAT,
    );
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
