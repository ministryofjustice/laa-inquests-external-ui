import { test, expect } from "../../fixtures/index.js";
import { copy, pageTitle } from "#tests/playwright/utils/copy.js";

const CONFIRM_REJECT = "pages.claim.confirmReject";
const POA_HEADING = (): string =>
  copy(`${CONFIRM_REJECT}.heading`, {
    claimType: copy("pages.claim.claimType.headingLabels.PAYMENT_ON_ACCOUNT"),
  });
const reason = (code: string): string =>
  copy(`${CONFIRM_REJECT}.reasons.${code}`);

test.describe("Claim - confirm reject", () => {
  test.beforeEach(async ({ page, authorizeStep }) => {
    await page.goto("/claim/search");
    await page
      .getByTestId("case-search-form")
      .getByLabel(copy("pages.claim.caseSearch.caseReferenceLabel"))
      .fill("force-rejected");
    await page
      .getByTestId("case-search-form")
      .getByRole("button", { name: copy("common.continue") })
      .click();
    await page.waitForURL("**/claim/results");
    await page
      .getByRole("table")
      .getByRole("row")
      .nth(1)
      .getByRole("link")
      .click();

    await page.waitForURL("**/claim/type");
    await page
      .getByLabel(copy("pages.claim.claimType.options.PAYMENT_ON_ACCOUNT"))
      .check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/subtype");
    await page
      .getByLabel(copy("pages.claim.claimSubtype.options.PROFIT_COST"))
      .check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/total-cost");
    await authorizeStep("/claim/evidence");
    await page.goto("/claim/evidence");
    await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().includes("/claim/evidence/upload") &&
          response.request().method() === "POST" &&
          response.status() === 201,
      ),
      page.setInputFiles("#documents", {
        name: "test-evidence.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("evidence content"),
      }),
    ]);
    await authorizeStep("/claim/check-your-answers");
    await page.goto("/claim/check-your-answers");

    await page
      .getByTestId("confirm-and-submit-form")
      .getByRole("button", {
        name: copy("pages.claim.checkYourAnswers.submitButton"),
      })
      .click();

    await page.waitForURL("**/claim/confirmation/reject");
  });

  test("renders the red rejection panel heading", async ({
    page,
    checkAccessibility,
  }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: POA_HEADING(),
      }),
    ).toBeVisible();
    await expect(page).toHaveTitle(pageTitle(POA_HEADING()));

    await expect(
      page.locator(".govuk-panel.app-panel--rejected"),
    ).toBeVisible();

    await checkAccessibility();
  });

  test("renders the rejection reasons heading and mapped descriptions", async ({
    page,
  }) => {
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: copy(`${CONFIRM_REJECT}.reasonsHeading`),
      }),
    ).toBeVisible();

    await expect(
      page.getByText(reason("MAX_POA_CLAIMS_EXCEEDED")),
    ).toBeVisible();
    await expect(
      page.getByText(reason("CLAIM_EXCEEDS_SUBSTANTIVE_COST_LIMIT")),
    ).toBeVisible();
  });

  test("renders unknown rejection reasons as raw reason code text", async ({
    page,
  }) => {
    await expect(
      page.getByText("UNLISTED_REJECTION_REASON_CODE"),
    ).toBeVisible();
  });

  test("renders what happens next section", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: copy(`${CONFIRM_REJECT}.whatHappensNextHeading`),
      }),
    ).toBeVisible();

    await expect(
      page.getByText(copy(`${CONFIRM_REJECT}.cannotEdit`)),
    ).toBeVisible();
    await expect(
      page.getByText(copy(`${CONFIRM_REJECT}.makeNew`)),
    ).toBeVisible();
  });

  test("renders a Make a new claim button linking to /claim", async ({
    page,
  }) => {
    const button = page.getByRole("button", {
      name: copy(`${CONFIRM_REJECT}.newClaimButton`),
    });

    await expect(button).toBeVisible();
    await expect(button).toHaveAttribute("href", "/claim");
  });

  test("does not render claim reference number or copy reference button", async ({
    page,
  }) => {
    await expect(
      page.getByText(copy("pages.claim.confirmSuccess.referenceLabel")),
    ).not.toBeVisible();
    await expect(
      page.getByRole("button", {
        name: copy("pages.claim.confirmSuccess.copyReferenceButton"),
      }),
    ).not.toBeVisible();
  });
});
