import { test, expect } from "../../fixtures/index.js";
import type { Page } from "@playwright/test";
import assert from "assert";
import { searchAndSelectCase } from "../../utils/claim-journey.js";
import { copy, pageTitle } from "../../utils/copy.js";
// These messages are owned by the SubmitClaim use case, so they stay in constants for now
import {
  CLAIM_SUBMIT_ERROR,
  TOTAL_CLAIM_ERROR,
} from "#src/infrastructure/locales/constants.js";

const CYA = "pages.claim.checkYourAnswers";
const text = (path: string): string => copy(`${CYA}.${path}`);
// The summary list component joins "Change" and the hidden text into the link name
const changeLink = (key: string): string =>
  `${copy("common.change")} ${text(`changeHidden.${key}`)}`;
const downloadLabel = (type: string, fileSize: string): string =>
  text("download").replace("{type}", type).replace("{fileSize}", fileSize);
const POA = "pages.claim.claimType.options.PAYMENT_ON_ACCOUNT";
const FINAL_BILL = "pages.claim.claimType.options.FINAL_BILL";
const subtype = (code: string): string =>
  copy(`pages.claim.claimSubtype.options.${code}`);
const RECOVERY_COSTS = "pages.claim.recoveryCosts";
const moneyLabel = (field: string): string =>
  `${copy(`${RECOVERY_COSTS}.${field}Label`)}${copy("common.inPounds")}`;
const yesNo = (answer: "YES" | "NO"): string =>
  copy(answer === "YES" ? "common.yes" : "common.no");
const outcome = (): string =>
  copy("pages.claim.inquestOutcome.options.ACCIDENT_OR_MISADVENTURE.text");

// Mirrors the ids/name returned by the mocked claim evidence endpoints in
// tests/playwright/factories/handlers/api.ts
const EVIDENCE_FILE_ID = "2f76cf9d-a90f-4f9c-8f27-bf22312c7138";
const NOT_FOUND_EVIDENCE_ID = "00000000-0000-0000-0000-000000000404";

async function uploadEvidence(page: Page): Promise<void> {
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
      buffer: Buffer.from("fake evidence content"),
    }),
  ]);
}

test.describe("Claim - confirm and submit", () => {
  test.beforeEach(async ({ page, authorizeStep }) => {
    await searchAndSelectCase(page, "INQ-YYY-001");
    await page.goto("/claim/type");
    await page.getByLabel(copy(POA)).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/subtype");
    await page.getByLabel(subtype("EXPERT_COST")).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/total-cost");
    await authorizeStep("/claim/check-your-answers");
    await page.goto("/claim/check-your-answers");
  });

  test("renders back link to the evidence page", async ({
    page,
    checkAccessibility,
  }) => {
    const backLink = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });

    await expect(backLink).toBeVisible();
    await expect(backLink).toHaveAttribute("href", "/claim/evidence");
    await checkAccessibility();
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await expect(page).toHaveTitle(pageTitle(text("heading")));
  });

  test("renders the page heading", async ({ page }) => {
    await expect(
      page.getByRole("heading", { level: 1, name: text("heading") }),
    ).toBeVisible();
  });

  test("renders the section headings", async ({ page }) => {
    const sectionHeadings = page.locator("h2.govuk-heading-m");

    await expect(
      sectionHeadings.filter({ hasText: text("sections.caseDetails") }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: text("sections.claimDetails"),
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      sectionHeadings.filter({ hasText: text("sections.cost") }),
    ).toBeVisible();
    await expect(
      sectionHeadings.filter({ hasText: text("sections.evidence") }),
    ).toBeVisible();
  });

  test("renders the case details card with its rows", async ({ page }) => {
    const card = page.getByTestId("case-details-summary-list");

    await expect(card).toContainText(text("rows.caseReferenceNumber"));
    await expect(card).toContainText(text("rows.clientFirstName"));
    await expect(card).toContainText(text("rows.clientLastName"));
    await expect(card).toContainText(text("rows.clientDateOfBirth"));
  });

  test("renders the claim details card with its rows", async ({ page }) => {
    const card = page.getByTestId("claim-details-summary-list");

    await expect(card).toContainText(text("cards.overview"));
    await expect(card).toContainText(text("rows.typeOfClaim"));
    await expect(card).toContainText(text("rows.typeOfPoa"));
  });

  test("renders the cost card with expected rows", async ({ page }) => {
    const card = page.getByTestId("cost-summary-list");

    await expect(card).toContainText(text("cards.totalClaimCost"));
    await expect(card).toContainText(text("rows.totalAt0"));
    await expect(card).toContainText(text("rows.netTotalAt20"));
    await expect(card).toContainText(text("rows.grossTotalAt20"));
  });

  test("renders None for each missing cost value", async ({ page }) => {
    const card = page.getByTestId("cost-summary-list");

    await expect(card.getByText(text("none"), { exact: true })).toHaveCount(3);
  });

  test("renders the cost card with values entered on the total-cost page", async ({
    page,
  }) => {
    await page.goto("/claim/total-cost");
    await page
      .getByLabel(copy("pages.claim.totalCost.poa.zeroVatTotalLabel"))
      .fill("10");
    await page
      .getByLabel(copy("pages.claim.totalCost.poa.netTotalLabel"))
      .fill("111.11");
    await page
      .getByLabel(copy("pages.claim.totalCost.poa.grossTotalLabel"))
      .fill("133.33");
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/evidence");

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
        buffer: Buffer.from("fake evidence content"),
      }),
    ]);

    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/check-your-answers");

    const card = page.getByTestId("cost-summary-list");
    await expect(card).toContainText("£10.00");
    await expect(card).toContainText("£111.11");
    await expect(card).toContainText("£133.33");
  });

  test("renders the evidence card with a row per uploaded file and view/download links", async ({
    page,
  }) => {
    await uploadEvidence(page);
    await page.goto("/claim/check-your-answers");

    const card = page.getByTestId("evidence-summary-list");

    await expect(card).toContainText(text("cards.supportingFiles"));
    await expect(card).toContainText("test-evidence.pdf");

    await expect(card.getByRole("link", { name: text("view") })).toHaveCount(1);
    await expect(
      card.getByRole("link", { name: downloadLabel("PDF", "1KB") }),
    ).toBeVisible();
  });

  test("View link opens the file inline in the same tab", async ({ page }) => {
    await uploadEvidence(page);
    await page.goto("/claim/check-your-answers");

    const viewLink = page
      .getByTestId("evidence-summary-list")
      .getByRole("link", { name: text("view") });

    await expect(viewLink).toHaveAttribute(
      "href",
      `/claim/evidence/${EVIDENCE_FILE_ID}/view`,
    );
    await expect(viewLink).not.toHaveAttribute("target", "_blank");
  });

  test("Download link points to the download route without opening a new tab", async ({
    page,
  }) => {
    await uploadEvidence(page);
    await page.goto("/claim/check-your-answers");

    const downloadLink = page
      .getByTestId("evidence-summary-list")
      .getByRole("link", { name: downloadLabel("PDF", "1KB") });

    await expect(downloadLink).toHaveAttribute(
      "href",
      `/claim/evidence/${EVIDENCE_FILE_ID}/download`,
    );
    await expect(downloadLink).not.toHaveAttribute("target", "_blank");
  });

  test("requesting the view route streams the file with an inline disposition", async ({
    page,
  }) => {
    await uploadEvidence(page);

    const response = await page.request.get(
      `/claim/evidence/${EVIDENCE_FILE_ID}/view`,
    );

    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("application/pdf");
    expect(response.headers()["content-disposition"]).toContain("inline");
  });

  test("requesting the download route streams the file with an attachment disposition", async ({
    page,
  }) => {
    await uploadEvidence(page);

    const response = await page.request.get(
      `/claim/evidence/${EVIDENCE_FILE_ID}/download`,
    );

    expect(response.status()).toBe(200);
    expect(response.headers()["content-disposition"]).toContain("attachment");
  });

  test("renders the not found page when the evidence does not exist", async ({
    page,
  }) => {
    const response = await page.request.get(
      `/claim/evidence/${NOT_FOUND_EVIDENCE_ID}/view`,
    );

    expect(response.status()).toBe(404);
    expect(await response.text()).toContain(copy("pages.error.notFound"));
  });

  test("renders Change links pointing to the correct pages", async ({
    page,
  }) => {
    const claimDetails = page.getByTestId("claim-details-summary-list");
    await expect(
      claimDetails.getByRole("link", { name: changeLink("typeOfClaim") }),
    ).toHaveAttribute("href", "/claim/type?from=check-your-answers");
    await expect(
      claimDetails.getByRole("link", { name: changeLink("typeOfPoa") }),
    ).toHaveAttribute("href", "/claim/subtype?from=check-your-answers");

    const cost = page.getByTestId("cost-summary-list");
    await expect(
      cost.getByRole("link", { name: changeLink("totalAt0") }),
    ).toHaveAttribute("href", "/claim/total-cost?from=check-your-answers");
    await expect(
      cost.getByRole("link", { name: changeLink("netTotalAt20") }),
    ).toHaveAttribute("href", "/claim/total-cost?from=check-your-answers");
    await expect(
      cost.getByRole("link", { name: changeLink("grossTotalAt20") }),
    ).toHaveAttribute("href", "/claim/total-cost?from=check-your-answers");

    const evidence = page.getByTestId("evidence-summary-list");
    await expect(
      evidence.getByRole("link", { name: changeLink("supportingFiles") }),
    ).toHaveAttribute("href", "/claim/evidence?from=check-your-answers");
  });

  test("renders the finish and submit button", async ({ page }) => {
    const form = page.getByTestId("confirm-and-submit-form");
    const submitButton = form.getByRole("button", {
      name: text("submitButton"),
    });

    await expect(submitButton).toBeVisible();
    await expect(submitButton).toHaveAttribute("type", "submit");
    await expect(submitButton).toHaveAttribute(
      "data-prevent-double-click",
      "true",
    );
  });

  test("displays the claim answers that were saved in the session", async ({
    page,
    authorizeStep,
  }) => {
    await page.goto("/claim/type");
    await page.getByLabel(copy(POA)).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/subtype");
    await page.getByLabel(subtype("EXPERT_COST")).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();

    await authorizeStep("/claim/check-your-answers");
    await page.goto("/claim/check-your-answers");

    const claimDetails = page.getByTestId("claim-details-summary-list");
    await expect(claimDetails).toContainText(copy(POA));
    await expect(claimDetails).toContainText(subtype("EXPERT_COST"));
  });

  test("displays the selected client details that were saved in the session", async ({
    page,
    authorizeStep,
  }) => {
    await page.goto("/claim");
    await page.getByLabel(copy("pages.claim.declaration.confirmLabel")).check();
    await page
      .getByRole("button", {
        name: copy("pages.claim.declaration.startButton"),
      })
      .click();
    await expect(page).toHaveURL("/claim/search");
    await page
      .getByTestId("case-search-form")
      .getByLabel(copy("pages.claim.caseSearch.caseReferenceLabel"))
      .fill("INQ-YYY-001");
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

    await authorizeStep("/claim/check-your-answers");
    await page.goto("/claim/check-your-answers");

    const caseDetails = page.getByTestId("case-details-summary-list");
    await expect(
      caseDetails.getByText("INQ-YYY-001", { exact: true }),
    ).toBeVisible();
    const texts = await caseDetails.getByRole("definition").allInnerTexts();
    assert.equal(texts.length, 4);
  });

  test("redirects to the claim confirmation success page when the claim is submitted", async ({
    page,
    authorizeStep,
  }) => {
    await searchAndSelectCase(page, "INQ-YYY-001");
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
        buffer: Buffer.from("fake evidence content"),
      }),
    ]);
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/check-your-answers");

    await page
      .getByTestId("confirm-and-submit-form")
      .getByRole("button", { name: text("submitButton") })
      .click();

    await expect(page).toHaveURL("/claim/confirmation/success");
  });

  test("displays a 'There is a problem' error summary when claim evidence is missing", async ({
    page,
    authorizeStep,
  }) => {
    await searchAndSelectCase(page, "INQ-YYY-001");
    await authorizeStep("/claim/check-your-answers");
    await page.goto("/claim/check-your-answers");
    await page
      .getByTestId("confirm-and-submit-form")
      .getByRole("button", { name: text("submitButton") })
      .click();

    await expect(page).toHaveURL("/claim/check-your-answers");
    await expect(
      page.getByRole("heading", { name: copy("common.errorSummaryTitle") }),
    ).toBeVisible();
    await expect(
      page.getByText(CLAIM_SUBMIT_ERROR.MISSING_CLAIM_EVIDENCE),
    ).toBeVisible();
  });

  test("displays a 'There is a problem' error summary when the API returns a 422", async ({
    page,
    authorizeStep,
  }) => {
    await page.goto("/claim");
    await page.getByLabel(copy("pages.claim.declaration.confirmLabel")).check();
    await page
      .getByRole("button", {
        name: copy("pages.claim.declaration.startButton"),
      })
      .click();
    await expect(page).toHaveURL("/claim/search");
    await page
      .getByTestId("case-search-form")
      .getByLabel(copy("pages.claim.caseSearch.caseReferenceLabel"))
      .fill("force-422");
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
        buffer: Buffer.from("fake evidence content"),
      }),
    ]);
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/check-your-answers");

    await page
      .getByTestId("confirm-and-submit-form")
      .getByRole("button", { name: text("submitButton") })
      .click();

    await expect(page).toHaveURL("/claim/check-your-answers");
    await expect(
      page.getByRole("heading", { name: copy("common.errorSummaryTitle") }),
    ).toBeVisible();
    await expect(
      page.getByText(TOTAL_CLAIM_ERROR.NET_TOTAL_HIGHER_THAN_GROSS_TOTAL),
    ).toBeVisible();
  });

  test("shows the Type of POA row when POA is the claim type", async ({
    page,
    authorizeStep,
  }) => {
    await page.goto("/claim/type");
    await page.getByLabel(copy(POA)).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/subtype");
    await page.getByLabel(subtype("EXPERT_COST")).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/total-cost");

    await authorizeStep("/claim/check-your-answers");
    await page.goto("/claim/check-your-answers");

    const claimDetails = page.getByTestId("claim-details-summary-list");
    await expect(claimDetails).toContainText(text("rows.typeOfPoa"));
    await expect(claimDetails).toContainText(subtype("EXPERT_COST"));
  });

  test("hides the Type of POA row when the claim type is not POA", async ({
    page,
    authorizeStep,
  }) => {
    await page.goto("/claim/type");
    await page.getByLabel(copy(FINAL_BILL)).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/total-cost");

    await authorizeStep("/claim/check-your-answers");
    await page.goto("/claim/check-your-answers");

    const claimDetails = page.getByTestId("claim-details-summary-list");
    await expect(claimDetails).not.toContainText(text("rows.typeOfPoa"));
  });

  test("continues the nil final bill questions after changing from POA at check your answers", async ({
    page,
    checkAccessibility,
  }) => {
    await page.getByRole("link", { name: changeLink("typeOfClaim") }).click();
    await page.getByLabel(copy(FINAL_BILL)).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await expect(page).toHaveURL("/claim/total-cost");
    await page
      .getByLabel(copy("pages.claim.totalCost.finalBill.grossAmountLabel"))
      .fill("0");
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await expect(page).toHaveURL("/claim/inquest-outcome");
    await page.getByLabel(outcome()).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/funding-post-inquest");
    await checkAccessibility();
  });

  test("continues the non-zero final bill journey after changing from POA at check your answers", async ({
    page,
    checkAccessibility,
  }) => {
    await page.getByRole("link", { name: changeLink("typeOfClaim") }).click();
    await page.getByLabel(copy(FINAL_BILL)).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await expect(page).toHaveURL("/claim/total-cost");
    await page
      .getByLabel(copy("pages.claim.totalCost.finalBill.grossAmountLabel"))
      .fill("1250.50");
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await expect(page).toHaveURL("/claim/final-bill-template");
    await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().includes("/claim/final-bill-template/upload") &&
          response.request().method() === "POST" &&
          response.status() === 201,
      ),
      page.setInputFiles("#documents", {
        name: "cost-template.xlsx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        buffer: Buffer.from("fake spreadsheet content"),
      }),
    ]);
    await page.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/evidence");
    await checkAccessibility();
  });

  test("hides the final bill cost file after changing to POA at check your answers", async ({
    page,
    checkAccessibility,
    authorizeStep,
  }) => {
    await page.goto("/claim/type");
    await page.getByLabel(copy(FINAL_BILL)).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page
      .getByLabel(copy("pages.claim.totalCost.finalBill.grossAmountLabel"))
      .fill("1250.50");
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await expect(page).toHaveURL("/claim/final-bill-template");
    await Promise.all([
      page.waitForResponse(
        (response) =>
          response.url().includes("/claim/final-bill-template/upload") &&
          response.request().method() === "POST" &&
          response.status() === 201,
      ),
      page.setInputFiles("#documents", {
        name: "cost-template.xlsx",
        mimeType:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        buffer: Buffer.from("fake spreadsheet content"),
      }),
    ]);
    await authorizeStep("/claim/check-your-answers");
    await page.goto("/claim/check-your-answers");
    await expect(page.getByTestId("cost-template-summary-list")).toBeVisible();
    await page.getByRole("link", { name: changeLink("typeOfClaim") }).click();
    await page.getByLabel(copy(POA)).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.getByLabel(subtype("EXPERT_COST")).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await authorizeStep("/claim/check-your-answers");
    await page.goto("/claim/check-your-answers");

    await expect(page.getByTestId("claim-details-summary-list")).toContainText(
      copy(POA),
    );
    await expect(page.getByTestId("cost-template-summary-list")).toHaveCount(0);
    await expect(page.getByTestId("counsel-summary-list")).toHaveCount(0);
    await expect(page.getByTestId("inquest-details-summary-list")).toHaveCount(
      0,
    );
    await expect(
      page.getByRole("link", { name: changeLink("claimCostFile") }),
    ).toHaveCount(0);
    await checkAccessibility();
  });

  test("hides final-bill-only details and change links for a POA profit cost claim", async ({
    page,
    authorizeStep,
  }) => {
    await page.goto("/claim/type");
    await page.getByLabel(copy(FINAL_BILL)).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/total-cost");

    await authorizeStep("/claim/inquest-outcome");
    await page.goto("/claim/inquest-outcome");
    await page.getByLabel(outcome()).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.getByLabel(copy("common.yes"), { exact: true }).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.getByLabel(copy("common.yes"), { exact: true }).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/recovery-costs");

    await page.goto("/claim/type");
    await page.getByLabel(copy(POA)).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.getByLabel(subtype("PROFIT_COST")).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/total-cost");
    await authorizeStep("/claim/check-your-answers");
    const response = await page.goto("/claim/check-your-answers");

    expect(response?.status()).toBe(200);
    await expect(
      page.getByRole("heading", { level: 1, name: text("heading") }),
    ).toBeVisible();

    await expect(
      page.getByRole("heading", { name: text("sections.otherClaimDetails") }),
    ).toHaveCount(0);
    await expect(page.getByTestId("inquest-details-summary-list")).toHaveCount(
      0,
    );
    await expect(
      page.getByTestId("alternative-funding-details-summary-list"),
    ).toHaveCount(0);
    await expect(
      page.getByTestId("financial-recovery-costs-summary-list"),
    ).toHaveCount(0);
    await expect(
      page.locator(
        'a[href^="/claim/inquest-outcome"], a[href^="/claim/funding-post-inquest"], a[href^="/claim/pre-cert-costs"], a[href^="/claim/paying-party"], a[href^="/claim/recovery-costs"]',
      ),
    ).toHaveCount(0);
  });

  test("renders the Counsel card with its rows for a final bill with counsel", async ({
    page,
    authorizeStep,
  }) => {
    await page.goto("/claim/type");
    await page.getByLabel(copy(FINAL_BILL)).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/total-cost");

    await authorizeStep("/claim/counsel-number");
    await page.goto("/claim/counsel-number");
    await page
      .getByLabel(copy("pages.claim.counselNumber.options.2"), { exact: true })
      .check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/counsel-pay-confirmation");
    await page
      .getByLabel(copy("pages.claim.counselPayConfirmation.confirmLabel"))
      .check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/end-date");
    await page.getByLabel("Day").fill("1");
    await page.getByLabel("Month").fill("2");
    await page.getByLabel("Year").fill("2025");
    await page.getByRole("button", { name: copy("common.continue") }).click();

    await authorizeStep("/claim/check-your-answers");
    await page.goto("/claim/check-your-answers");

    const card = page.getByTestId("counsel-summary-list");
    await expect(card).toContainText(text("cards.counsel"));
    await expect(card).toContainText(text("rows.counselInstructed"));
    await expect(card).toContainText(text("rows.counselPaid"));
    await expect(card).toContainText(copy("pages.claim.endDate.legend"));
    await expect(
      card.getByRole("link", { name: changeLink("lastWorkingDate") }),
    ).toHaveAttribute("href", "/claim/end-date?from=check-your-answers");
  });

  test.describe("Other claim details", () => {
    test.beforeEach(async ({ page, authorizeStep }) => {
      await page.goto("/claim/type");
      await page.getByLabel(copy(FINAL_BILL)).check();
      await page.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForURL("**/claim/total-cost");
      await authorizeStep("/claim/check-your-answers");
      await page.goto("/claim/check-your-answers");
    });

    async function answerFunding(
      page: Page,
      answer: "YES" | "NO",
    ): Promise<void> {
      await page.goto("/claim/inquest-outcome");
      await page.getByLabel(outcome()).check();
      await page.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForURL("**/claim/funding-post-inquest");
      await page.getByLabel(yesNo(answer), { exact: true }).check();
      await page.getByRole("button", { name: copy("common.continue") }).click();
    }

    async function completeRecoveryJourney(page: Page): Promise<void> {
      await answerFunding(page, "YES");
      await page.waitForURL("**/claim/inquest-outcome-recovery");
      await page.getByLabel(copy("common.yes"), { exact: true }).check();
      await page.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForURL("**/claim/recovery-costs");
      await page.getByLabel(moneyLabel("costs"), { exact: true }).fill("100");
      await page.getByLabel(copy(`${RECOVERY_COSTS}.damagesLabel`)).fill("200");
      await page
        .getByLabel(copy(`${RECOVERY_COSTS}.interestLabel`))
        .fill("300");
      await page
        .getByLabel(copy(`${RECOVERY_COSTS}.previousPreCertificateCostsLabel`))
        .fill("400");
      await page.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForURL("**/claim/paying-party");
      await page
        .getByLabel(copy("pages.claim.payingParty.heading"))
        .fill("Acme Ltd");
      await page.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForURL("**/claim/check-your-answers");
    }

    async function completePreCertJourney(page: Page): Promise<void> {
      await answerFunding(page, "YES");
      await page.waitForURL("**/claim/inquest-outcome-recovery");
      await page.getByLabel(copy("common.no"), { exact: true }).check();
      await page.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForURL("**/claim/pre-cert-costs");
      await page
        .getByLabel(copy("pages.claim.preCertCosts.amountLabel"))
        .fill("400");
      await page.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForURL("**/claim/paying-party");
      await page
        .getByLabel(copy("pages.claim.payingParty.heading"))
        .fill("Acme Ltd");
      await page.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForURL("**/claim/check-your-answers");
    }

    test("renders the Other claim details heading", async ({ page }) => {
      await expect(
        page
          .locator("h2.govuk-heading-m")
          .filter({ hasText: text("sections.otherClaimDetails") }),
      ).toBeVisible();
    });

    test("renders the Inquest details card for a final bill", async ({
      page,
    }) => {
      const card = page.getByTestId("inquest-details-summary-list");

      await expect(card).toContainText(text("cards.inquestDetails"));
      await expect(card).toContainText(text("rows.inquestOutcome"));
      await expect(card).toContainText(text("rows.alternativeFunding"));
    });

    test("renders the recovery cards with their rows and values when the recovery cost was made", async ({
      page,
    }) => {
      await completeRecoveryJourney(page);

      const inquest = page.getByTestId("inquest-details-summary-list");
      await expect(inquest).toContainText(outcome());
      await expect(inquest).toContainText(copy("common.yes"));

      const alternativeFunding = page.getByTestId(
        "alternative-funding-details-summary-list",
      );
      await expect(alternativeFunding).toContainText(
        text("cards.alternativeFundingDetails"),
      );
      await expect(alternativeFunding).toContainText(
        text("rows.recoveryCostMade"),
      );
      await expect(alternativeFunding).not.toContainText(
        copy(`${RECOVERY_COSTS}.previousPreCertificateCostsLabel`),
      );
      await expect(alternativeFunding).toContainText(text("rows.payingParty"));
      await expect(alternativeFunding).toContainText("Acme Ltd");

      const financial = page.getByTestId(
        "financial-recovery-costs-summary-list",
      );
      await expect(financial).toContainText(
        text("cards.financialRecoveryCosts"),
      );
      await expect(financial).toContainText(
        copy(`${RECOVERY_COSTS}.costsLabel`),
      );
      await expect(financial).toContainText("£100.00");
      await expect(financial).toContainText("£200.00");
      await expect(financial).toContainText("£300.00");
      await expect(financial).toContainText("£400.00");
    });

    test("shows the pre-certificate costs row and hides the financial recovery costs card when the recovery cost was not made", async ({
      page,
    }) => {
      await completePreCertJourney(page);

      const alternativeFunding = page.getByTestId(
        "alternative-funding-details-summary-list",
      );
      await expect(alternativeFunding).toContainText(
        text("rows.recoveryCostMade"),
      );
      await expect(alternativeFunding).toContainText(
        copy(`${RECOVERY_COSTS}.previousPreCertificateCostsLabel`),
      );
      await expect(alternativeFunding).toContainText("£400.00");
      await expect(alternativeFunding).toContainText(text("rows.payingParty"));
      await expect(alternativeFunding).toContainText("Acme Ltd");

      const changeLink = alternativeFunding.locator(
        'a[href="/claim/pre-cert-costs?from=check-your-answers"]',
      );
      await expect(changeLink).toBeVisible();

      await expect(
        page.getByTestId("financial-recovery-costs-summary-list"),
      ).toHaveCount(0);
    });

    test("renders a single panel-level Change link for financial recovery costs", async ({
      page,
    }) => {
      await completeRecoveryJourney(page);

      const financial = page.getByTestId(
        "financial-recovery-costs-summary-list",
      );
      const changeLinks = financial.getByRole("link", {
        name: copy("common.change"),
      });

      await expect(changeLinks).toHaveCount(1);
      await expect(changeLinks).toHaveAttribute(
        "href",
        "/claim/recovery-costs?from=check-your-answers",
      );
    });

    test("clears previously entered financial recovery costs when the answer is changed away from Yes", async ({
      page,
    }) => {
      await completeRecoveryJourney(page);

      const alternativeFunding = page.getByTestId(
        "alternative-funding-details-summary-list",
      );
      await alternativeFunding
        .locator(
          'a[href="/claim/inquest-outcome-recovery?from=check-your-answers"]',
        )
        .click();
      await page.waitForURL("**/claim/inquest-outcome-recovery**");
      await page.getByLabel(copy("common.no"), { exact: true }).check();
      await page.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForURL("**/claim/pre-cert-costs");
      await page
        .getByLabel(copy("pages.claim.preCertCosts.amountLabel"))
        .fill("400");
      await page.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForURL("**/claim/check-your-answers");

      await page.goto("/claim/inquest-outcome-recovery");
      await page.getByLabel(copy("common.yes"), { exact: true }).check();
      await page.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForURL("**/claim/recovery-costs");

      await expect(
        page.getByLabel(moneyLabel("costs"), { exact: true }),
      ).toHaveValue("");
    });

    test("returns straight to check your answers after changing financial recovery costs", async ({
      page,
    }) => {
      await completeRecoveryJourney(page);

      await page
        .getByTestId("financial-recovery-costs-summary-list")
        .getByRole("link", { name: copy("common.change") })
        .click();
      await page.waitForURL("**/claim/recovery-costs**");
      await expect(
        page.getByRole("link", { name: copy("common.back"), exact: true }),
      ).toHaveAttribute("href", "/claim/check-your-answers");

      await page.getByLabel(moneyLabel("costs"), { exact: true }).fill("150");
      await page.getByRole("button", { name: copy("common.continue") }).click();

      await page.waitForURL("**/claim/check-your-answers");
      await expect(
        page.getByTestId("financial-recovery-costs-summary-list"),
      ).toContainText("£150.00");
    });

    test("returns straight to check your answers after changing previous pre-certificate costs", async ({
      page,
    }) => {
      await completePreCertJourney(page);

      await page
        .getByTestId("alternative-funding-details-summary-list")
        .locator('a[href="/claim/pre-cert-costs?from=check-your-answers"]')
        .click();
      await page.waitForURL("**/claim/pre-cert-costs**");
      await expect(
        page.getByRole("link", { name: copy("common.back"), exact: true }),
      ).toHaveAttribute("href", "/claim/check-your-answers");

      await page
        .getByLabel(copy("pages.claim.preCertCosts.amountLabel"))
        .fill("450");
      await page.getByRole("button", { name: copy("common.continue") }).click();

      await page.waitForURL("**/claim/check-your-answers");
      await expect(
        page.getByTestId("alternative-funding-details-summary-list"),
      ).toContainText("£450.00");
    });

    test("routes through the dependent cost page whose back link returns to recovery cost made when changing the recovery cost made answer", async ({
      page,
    }) => {
      await completeRecoveryJourney(page);

      await page
        .getByTestId("alternative-funding-details-summary-list")
        .locator(
          'a[href="/claim/inquest-outcome-recovery?from=check-your-answers"]',
        )
        .click();
      await page.waitForURL("**/claim/inquest-outcome-recovery**");
      await page.getByLabel(copy("common.no"), { exact: true }).check();
      await page.getByRole("button", { name: copy("common.continue") }).click();

      await page.waitForURL("**/claim/pre-cert-costs");
      await expect(
        page.getByRole("link", { name: copy("common.back"), exact: true }),
      ).toHaveAttribute("href", "/claim/inquest-outcome-recovery");

      await page
        .getByLabel(copy("pages.claim.preCertCosts.amountLabel"))
        .fill("400");
      await page.getByRole("button", { name: copy("common.continue") }).click();

      await page.waitForURL("**/claim/check-your-answers");
    });

    test("hides the recovery cards when funding post-inquest is No", async ({
      page,
    }) => {
      await answerFunding(page, "NO");
      await page.waitForURL("**/claim/check-your-answers");

      await expect(
        page.getByTestId("inquest-details-summary-list"),
      ).toBeVisible();
      await expect(
        page.getByTestId("alternative-funding-details-summary-list"),
      ).toHaveCount(0);
      await expect(
        page.getByTestId("financial-recovery-costs-summary-list"),
      ).toHaveCount(0);
    });
  });
});

test.describe("Claim - confirm and submit without a selected case", () => {
  test("redirects to the claim start page when no case has been selected", async ({
    page,
    authorizeStep,
  }) => {
    await authorizeStep("/claim/check-your-answers");
    await page.goto("/claim/check-your-answers");

    await page
      .getByTestId("confirm-and-submit-form")
      .getByRole("button", { name: text("submitButton") })
      .click();

    await expect(page).toHaveURL("/claim");
  });
});
