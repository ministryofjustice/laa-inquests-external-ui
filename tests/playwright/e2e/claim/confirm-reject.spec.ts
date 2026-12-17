import { test, expect } from "../../fixtures/index.js";
import { submitPoaClaimWithEvidence } from "../../utils/claim-journey.js";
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
    await submitPoaClaimWithEvidence(page, authorizeStep, {
      caseReference: "force-rejected",
      fileName: "test-evidence.pdf",
    });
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
