import { test, expect } from "../../fixtures/index.js";
import { copy, pageTitle } from "#tests/playwright/utils/copy.js";

const CONFIRM_SUCCESS = "pages.claim.confirmSuccess";
const POA_HEADING = (): string =>
  copy(`${CONFIRM_SUCCESS}.heading`, {
    claimType: copy("pages.claim.claimType.headingLabels.PAYMENT_ON_ACCOUNT"),
  });
import { searchAndSelectCase } from "../../utils/claim-journey.js";

test.describe("Claim - confirm success", () => {
  test.beforeEach(async ({ page, authorizeStep }) => {
    await searchAndSelectCase(page, "INQ-YYY-001");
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
    await page.waitForURL("**/claim/confirmation/success");
  });

  test("renders the panel heading", async ({ page, checkAccessibility }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: POA_HEADING(),
      }),
    ).toBeVisible();

    await checkAccessibility();
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await expect(page).toHaveTitle(pageTitle(POA_HEADING()));
  });

  test("renders the claim reference number returned from the API", async ({
    page,
  }) => {
    await expect(
      page.getByText(copy(`${CONFIRM_SUCCESS}.referenceLabel`)),
    ).toBeVisible();
    await expect(page.locator(".govuk-panel__body")).toContainText(
      "INQC-TEST-0042",
    );
  });

  test("renders the What happens next heading", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: copy(`${CONFIRM_SUCCESS}.whatHappensNextHeading`),
      }),
    ).toBeVisible();
  });

  test("renders the what happens next body text", async ({ page }) => {
    await expect(page.getByText(copy(`${CONFIRM_SUCCESS}.body`))).toBeVisible();
  });

  test("renders a Make a new claim button linking to /claim", async ({
    page,
  }) => {
    const button = page.getByRole("button", {
      name: copy(`${CONFIRM_SUCCESS}.newClaimButton`),
    });

    await expect(button).toBeVisible();
    await expect(button).toHaveAttribute("href", "/claim");
  });

  test("renders a Copy reference number button that copies the claim reference", async ({
    page,
  }) => {
    await page.evaluate(() => {
      (
        window as typeof window & { copiedClaimReference?: string }
      ).copiedClaimReference = "";
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            (
              window as typeof window & { copiedClaimReference?: string }
            ).copiedClaimReference = text;
          },
        },
      });
    });

    const button = page.getByRole("button", {
      name: copy(`${CONFIRM_SUCCESS}.copyReferenceButton`),
    });

    await expect(button).toBeVisible();
    await button.click();

    await expect
      .poll(async () =>
        page.evaluate(
          () =>
            (window as typeof window & { copiedClaimReference?: string })
              .copiedClaimReference,
        ),
      )
      .toBe("INQC-TEST-0042");

    await expect(page.locator("#copy-claim-reference-number")).toHaveText(
      copy(`${CONFIRM_SUCCESS}.copiedButton`),
    );
    await expect(page.locator("#copy-alert")).toHaveText(
      copy(`${CONFIRM_SUCCESS}.copiedAlert`),
    );
  });
});
