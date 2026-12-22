import type { Page } from "@playwright/test";
import {
  copy,
  copyGroup,
  escapeRegExp,
  pageTitle,
} from "#tests/playwright/utils/copy.js";
import { MAX_MONETARY_INPUT_LENGTH } from "#src/infrastructure/locales/constants.js";
import { test, expect } from "../../fixtures/index.js";
import { validateCSRFToken } from "../../utils/govuk-validators.js";

const RECOVERY_COSTS = "pages.claim.recoveryCosts";
const FINANCIAL_RECOVERY_COSTS_ERROR = copyGroup(
  "forms.financialRecoveryCosts.errors",
);
// The visually hidden suffix is part of the accessible name
const moneyLabel = (field: string): string =>
  `${copy(`${RECOVERY_COSTS}.${field}Label`)}${copy("common.inPounds")}`;

// Recovery costs is only reached when the recovery cost has been made (Yes)
async function answerRecoveryCostMadeYesAndContinue(page: Page): Promise<void> {
  await page.goto("/claim/inquest-outcome-recovery");
  const form = page.getByTestId("inquest-outcome-recovery-form");
  await form.getByLabel(copy("common.yes"), { exact: true }).check();
  await form.getByRole("button", { name: copy("common.continue") }).click();
}

test.describe("Claim - financial recovery costs", () => {
  test("redirects to inquest outcome recovery when accessed directly without an answer", async ({
    page,
  }) => {
    await page.goto("/claim/recovery-costs");

    await expect(page).toHaveURL("/claim/inquest-outcome-recovery");
  });

  test("redirects to inquest outcome recovery when the recovery cost has not been made", async ({
    page,
    authorizeStep,
  }) => {
    await page.goto("/claim/inquest-outcome-recovery");
    const recoveryForm = page.getByTestId("inquest-outcome-recovery-form");
    await recoveryForm.getByLabel(copy("common.no"), { exact: true }).check();
    await recoveryForm
      .getByRole("button", { name: copy("common.continue") })
      .click();

    await authorizeStep("/claim/recovery-costs");
    await page.goto("/claim/recovery-costs");

    await expect(page).toHaveURL("/claim/inquest-outcome-recovery");
  });

  test.describe("page content", () => {
    test.beforeEach(async ({ page }) => {
      await answerRecoveryCostMadeYesAndContinue(page);
    });

    test("renders back link to inquest outcome recovery", async ({
      page,
      checkAccessibility,
    }) => {
      const backLink = page.getByRole("link", {
        name: copy("common.back"),
        exact: true,
      });

      await expect(backLink).toBeVisible();
      await expect(backLink).toHaveAttribute(
        "href",
        "/claim/inquest-outcome-recovery",
      );

      await checkAccessibility();
    });

    test("renders page heading", async ({ page }) => {
      await expect(
        page.getByRole("heading", {
          level: 1,
          name: copy(`${RECOVERY_COSTS}.heading`),
        }),
      ).toBeVisible();
    });

    test("sets the browser tab title from the page heading", async ({
      page,
    }) => {
      await expect(page).toHaveTitle(
        pageTitle(copy(`${RECOVERY_COSTS}.heading`)),
      );
    });

    test("renders the four currency inputs", async ({ page }) => {
      const form = page.getByTestId("recovery-costs-form");

      await expect(
        form.getByLabel(moneyLabel("costs"), { exact: true }),
      ).toBeVisible();
      await expect(form.getByLabel(moneyLabel("damages"))).toBeVisible();
      await expect(form.getByLabel(moneyLabel("interest"))).toBeVisible();
      await expect(
        form.getByLabel(moneyLabel("previousPreCertificateCosts")),
      ).toBeVisible();
    });

    test("announces the currency in the accessible name of every money input", async ({
      page,
    }) => {
      const inputs = page
        .getByTestId("recovery-costs-form")
        .getByRole("textbox");

      await expect(inputs).toHaveCount(4);
      for (const input of await inputs.all()) {
        await expect(input).toHaveAccessibleName(
          new RegExp(`${escapeRegExp(copy("common.inPounds"))}$`),
        );
      }
    });

    test("includes a csrf token in the form", async ({ page }) => {
      await validateCSRFToken(page.getByTestId("recovery-costs-form"));
    });

    test("renders continue button", async ({ page }) => {
      const form = page.getByTestId("recovery-costs-form");
      const continueButton = form.getByRole("button", {
        name: copy("common.continue"),
      });

      await expect(continueButton).toBeVisible();
      await expect(continueButton).toHaveAttribute("type", "submit");
    });
  });

  test.describe("validation and submission", () => {
    test.beforeEach(async ({ page }) => {
      await answerRecoveryCostMadeYesAndContinue(page);
    });

    test("allows all fields to be blank and continues to paying party", async ({
      page,
      checkAccessibility,
    }) => {
      const form = page.getByTestId("recovery-costs-form");

      await form.getByRole("button", { name: copy("common.continue") }).click();

      await expect(page).toHaveURL("/claim/paying-party");

      await checkAccessibility();
    });

    test("rejects recovery costs longer than 35 characters", async ({
      page,
    }) => {
      const form = page.getByTestId("recovery-costs-form");

      await form
        .getByLabel(moneyLabel("costs"), { exact: true })
        .fill("1".repeat(36));
      await form.getByRole("button", { name: copy("common.continue") }).click();

      await expect(page).toHaveURL("/claim/recovery-costs");
      await expect(page.locator("#costs-error")).toContainText(
        copy("forms.financialRecoveryCosts.errors.COSTS_TOO_LONG", {
          max: MAX_MONETARY_INPUT_LENGTH,
        }),
      );
    });

    for (const { field, errorCode, inputId } of [
      {
        field: "costs",
        errorCode: "INVALID_COSTS",
        inputId: "costs",
      },
      {
        field: "damages",
        errorCode: "INVALID_DAMAGES",
        inputId: "damages",
      },
      {
        field: "interest",
        errorCode: "INVALID_INTEREST",
        inputId: "interest",
      },
      {
        field: "previousPreCertificateCosts",
        errorCode: "INVALID_PREVIOUS_PRE_CERTIFICATE_COSTS",
        inputId: "previous-pre-certificate-costs",
      },
    ] as const) {
      test(`shows a validation error when ${field} is not a valid amount`, async ({
        page,
        checkAccessibility,
      }) => {
        const form = page.getByTestId("recovery-costs-form");
        const expectedError = FINANCIAL_RECOVERY_COSTS_ERROR[errorCode];

        await form.getByLabel(moneyLabel(field), { exact: true }).fill("abc");
        await form
          .getByRole("button", { name: copy("common.continue") })
          .click();

        const summaryLink = page.getByRole("link", { name: expectedError });
        await expect(page).toHaveURL("/claim/recovery-costs");
        await expect(summaryLink).toBeVisible();
        await expect(summaryLink).toHaveAttribute("href", `#${inputId}`);
        await expect(page.locator(`#${inputId}-error`)).toContainText(
          expectedError,
        );
        await checkAccessibility();
      });
    }

    test("saves the entered values and continues to paying party", async ({
      page,
    }) => {
      const form = page.getByTestId("recovery-costs-form");

      await form.getByLabel(moneyLabel("costs"), { exact: true }).fill("100");
      await form.getByLabel(copy(`${RECOVERY_COSTS}.damagesLabel`)).fill("200");
      await form
        .getByLabel(copy(`${RECOVERY_COSTS}.interestLabel`))
        .fill("300");
      await form
        .getByLabel(copy(`${RECOVERY_COSTS}.previousPreCertificateCostsLabel`))
        .fill("400");
      await form.getByRole("button", { name: copy("common.continue") }).click();

      await expect(page).toHaveURL("/claim/paying-party");

      await page.goto("/claim/recovery-costs");
      await expect(
        page
          .getByTestId("recovery-costs-form")
          .getByLabel(moneyLabel("costs"), { exact: true }),
      ).toHaveValue("100");
    });
  });
});
