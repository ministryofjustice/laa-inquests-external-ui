import type { Page } from "@playwright/test";
import type { AuthorizeStep } from "../fixtures/index.js";
import { copy } from "./copy.js";
import { multiFileUpload } from "./uploads/index.js";

export async function searchAndSelectCase(
  page: Page,
  caseReference: string,
): Promise<void> {
  await page.goto("/claim/search");
  await page
    .getByTestId("case-search-form")
    .getByLabel(copy("pages.claim.caseSearch.caseReferenceLabel"))
    .fill(caseReference);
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
}

export async function goToFinalBillTemplate(page: Page): Promise<void> {
  await searchAndSelectCase(page, "INQ-YYY-001");
  await page
    .getByLabel(copy("pages.claim.claimType.options.FINAL_BILL"))
    .check();
  await page.getByRole("button", { name: copy("common.continue") }).click();
  await page.waitForURL("**/claim/total-cost");
  await page
    .getByLabel(copy("pages.claim.totalCost.finalBill.grossAmountLabel"))
    .fill("1250.50");
  await page.getByRole("button", { name: copy("common.continue") }).click();
  await page.waitForURL("**/claim/final-bill-template");
}

export async function goToClaimEvidence(
  page: Page,
  authorizeStep: AuthorizeStep,
): Promise<void> {
  await searchAndSelectCase(page, "INQ-YYY-001");
  await authorizeStep("/claim/evidence");
  await page.goto("/claim/evidence");
}

export async function submitPoaClaimWithEvidence(
  page: Page,
  authorizeStep: AuthorizeStep,
  { caseReference, fileName }: { caseReference: string; fileName: string },
): Promise<void> {
  await searchAndSelectCase(page, caseReference);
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
  await multiFileUpload(page, {
    routeBase: "/claim/evidence",
    mimeType: "application/pdf",
  }).upload(fileName);
  await submitClaimFromCheckYourAnswers(page, authorizeStep);
}

export async function submitClaimFromCheckYourAnswers(
  page: Page,
  authorizeStep: AuthorizeStep,
): Promise<void> {
  await authorizeStep("/claim/check-your-answers");
  await page.goto("/claim/check-your-answers");
  await page
    .getByTestId("confirm-and-submit-form")
    .getByRole("button", {
      name: copy("pages.claim.checkYourAnswers.submitButton"),
    })
    .click();
}

export async function changeFinalBillToNilBill(
  page: Page,
  authorizeStep: AuthorizeStep,
): Promise<void> {
  await authorizeStep("/claim/total-cost");
  await page.goto("/claim/total-cost");
  await page
    .getByLabel(copy("pages.claim.totalCost.finalBill.grossAmountLabel"))
    .fill("0");
  await page.getByRole("button", { name: copy("common.continue") }).click();
  await page.waitForURL("**/claim/inquest-outcome");
}
