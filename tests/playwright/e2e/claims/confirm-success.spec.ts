import { test, expect } from "../../fixtures/index.js";
import { submitPoaClaimWithEvidence } from "../../utils/claim-journey.js";

test.describe("Claim - confirm success", () => {
  test.beforeEach(async ({ page, authorizeStep }) => {
    await submitPoaClaimWithEvidence(page, authorizeStep, {
      caseReference: "INQ-YYY-001",
      fileName: "test-evidence.pdf",
    });
    await page.waitForURL("**/claim/confirmation/success");
  });

  test("renders the panel heading", async ({ page, checkAccessibility }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Payment on account claim has been submitted",
      }),
    ).toBeVisible();

    await checkAccessibility();
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await expect(page).toHaveTitle(
      /Payment on account claim has been submitted – Legal aid at inquests – GOV\.UK/,
    );
  });

  test("renders the claim reference number returned from the API", async ({
    page,
  }) => {
    await expect(page.getByText("Claim reference number")).toBeVisible();
    await expect(page.locator(".govuk-panel__body")).toContainText(
      "INQC-TEST-0042",
    );
  });

  test("renders the What happens next heading", async ({ page }) => {
    await expect(
      page.getByRole("heading", { level: 2, name: "What happens next" }),
    ).toBeVisible();
  });

  test("renders the what happens next body text", async ({ page }) => {
    await expect(
      page.getByText(
        "Your claim has been successfully submitted, we will get back to you shortly with our decision and next steps.",
      ),
    ).toBeVisible();
  });

  test("renders a Make a new claim button linking to /claim", async ({
    page,
  }) => {
    const button = page.getByRole("button", { name: "Make a new claim" });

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

    const button = page.getByRole("button", { name: "Copy reference number" });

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
  });
});
