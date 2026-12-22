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

const PRE_CERT = "pages.claim.preCertCosts";
const PRE_CERTIFICATE_COSTS_ERROR = copyGroup(
  "forms.preCertificateCosts.errors",
);
// The visually hidden suffix is part of the accessible name
const amountLabel = (): string =>
  `${copy(`${PRE_CERT}.amountLabel`)}${copy("common.inPounds")}`;

// Pre-certificate costs is only reached when the recovery cost has not been made (No / Don't know)
async function answerRecoveryCostMadeAndContinue(
  page: Page,
  answer: "NO" | "DONT_KNOW",
): Promise<void> {
  await page.goto("/claim/inquest-outcome-recovery");
  const form = page.getByTestId("inquest-outcome-recovery-form");
  await form
    .getByLabel(copy(answer === "NO" ? "common.no" : "common.dontKnow"), {
      exact: true,
    })
    .check();
  await form.getByRole("button", { name: copy("common.continue") }).click();
}

test.describe("Claim - pre-certificate costs", () => {
  test("redirects to inquest outcome recovery when accessed directly without an answer", async ({
    page,
  }) => {
    await page.goto("/claim/pre-cert-costs");

    await expect(page).toHaveURL("/claim/inquest-outcome-recovery");
  });

  test("redirects to recovery costswhen the recovery cost has been made", async ({
    page,
  }) => {
    await page.goto("/claim/inquest-outcome-recovery");
    const recoveryForm = page.getByTestId("inquest-outcome-recovery-form");
    await recoveryForm.getByLabel(copy("common.yes"), { exact: true }).check();
    await recoveryForm
      .getByRole("button", { name: copy("common.continue") })
      .click();
    await page.waitForLoadState("domcontentloaded");

    await page.goto("/claim/pre-cert-costs");

    await expect(page).toHaveURL("/claim/recovery-costs");
  });

  test.describe("page content", () => {
    test.beforeEach(async ({ page }) => {
      await answerRecoveryCostMadeAndContinue(page, "NO");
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
          name: copy(`${PRE_CERT}.heading`),
        }),
      ).toBeVisible();
    });

    test("sets the browser tab title from the page heading", async ({
      page,
    }) => {
      await expect(page).toHaveTitle(pageTitle(copy(`${PRE_CERT}.heading`)));
    });

    test("renders the explanation of pre-certificate costs", async ({
      page,
    }) => {
      await expect(page.getByText(copy(`${PRE_CERT}.intro`))).toBeVisible();
    });

    test("renders the currency input", async ({ page }) => {
      const form = page.getByTestId("pre-certificate-costs-form");

      await expect(form.getByLabel(amountLabel())).toBeVisible();
      await expect(form.getByRole("textbox")).toHaveAccessibleName(
        new RegExp(`${escapeRegExp(copy("common.inPounds"))}$`),
      );
    });

    test("rejects pre-certificate costs longer than 35 characters", async ({
      page,
    }) => {
      const form = page.getByTestId("pre-certificate-costs-form");

      await form.getByLabel(amountLabel()).fill("1".repeat(36));
      await form.getByRole("button", { name: copy("common.continue") }).click();

      await expect(page).toHaveURL("/claim/pre-cert-costs");
      await expect(page.locator("#pre-certificate-costs-error")).toContainText(
        copy("forms.preCertificateCosts.errors.TOO_LONG", {
          max: MAX_MONETARY_INPUT_LENGTH,
        }),
      );
    });

    test("includes a csrf token in the form", async ({ page }) => {
      await validateCSRFToken(page.getByTestId("pre-certificate-costs-form"));
    });

    test("renders continue button", async ({ page }) => {
      const form = page.getByTestId("pre-certificate-costs-form");
      const continueButton = form.getByRole("button", {
        name: copy("common.continue"),
      });

      await expect(continueButton).toBeVisible();
      await expect(continueButton).toHaveAttribute("type", "submit");
    });
  });

  for (const answer of ["NO", "DONT_KNOW"] as const) {
    test.describe(`when the recovery cost has not been made (${answer})`, () => {
      test.beforeEach(async ({ page }) => {
        await answerRecoveryCostMadeAndContinue(page, answer);
      });

      test("allows the field to be blank and continues to paying party", async ({
        page,
        checkAccessibility,
      }) => {
        const form = page.getByTestId("pre-certificate-costs-form");

        await form
          .getByRole("button", { name: copy("common.continue") })
          .click();

        await expect(page).toHaveURL("/claim/paying-party");

        await checkAccessibility();
      });

      test("shows a validation error when the field is not a valid amount", async ({
        page,
        checkAccessibility,
      }) => {
        const form = page.getByTestId("pre-certificate-costs-form");

        await form.getByLabel(copy(`${PRE_CERT}.amountLabel`)).fill("abc");
        await form
          .getByRole("button", { name: copy("common.continue") })
          .click();

        await expect(page).toHaveURL("/claim/pre-cert-costs");
        const summaryLink = page.getByRole("link", {
          name: PRE_CERTIFICATE_COSTS_ERROR.INVALID,
        });
        await expect(summaryLink).toBeVisible();
        await expect(summaryLink).toHaveAttribute(
          "href",
          "#pre-certificate-costs",
        );
        await expect(
          page.locator("#pre-certificate-costs-error"),
        ).toContainText(PRE_CERTIFICATE_COSTS_ERROR.INVALID);
        await checkAccessibility();
      });

      test("saves the entered value and continues to paying party", async ({
        page,
      }) => {
        const form = page.getByTestId("pre-certificate-costs-form");

        await form.getByLabel(copy(`${PRE_CERT}.amountLabel`)).fill("400");
        await form
          .getByRole("button", { name: copy("common.continue") })
          .click();

        await expect(page).toHaveURL("/claim/paying-party");

        await page.goto("/claim/pre-cert-costs");
        await expect(
          page
            .getByTestId("pre-certificate-costs-form")
            .getByLabel(copy(`${PRE_CERT}.amountLabel`)),
        ).toHaveValue("400");
      });
    });
  }
});
