import { test, expect } from "../../fixtures/index.js";
import { copy, pageTitle } from "../../utils/copy.js";

const CASE_SEARCH = "pages.claim.caseSearch";
const RESULTS = `${CASE_SEARCH}.results`;

test.describe("Claim - case search results", () => {
  test.beforeEach(async ({ page }) => {
    console.log("Starting case-search result");
    await page.goto("/claim/search");
    await page
      .getByTestId("case-search-form")
      .getByLabel(copy(`${CASE_SEARCH}.caseReferenceLabel`))
      .fill("INQ-YYY-001");
    await page
      .getByTestId("case-search-form")
      .getByRole("button", { name: copy("common.continue") })
      .click();
    await page.waitForURL("**/claim/results");
  });

  test("renders back link to case search", async ({ page }) => {
    const backLink = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });

    await expect(backLink).toBeVisible();
    await expect(backLink).toHaveAttribute("href", "/claim/search");
  });

  test("renders page heading", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${RESULTS}.title`),
      }),
    ).toBeVisible();
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await expect(page).toHaveTitle(pageTitle(copy(`${RESULTS}.title`)));
  });

  test("renders results table with correct column headings", async ({
    page,
    checkAccessibility,
  }) => {
    const table = page.getByRole("table");

    await expect(table).toBeVisible();
    await expect(
      table.getByRole("columnheader", {
        name: copy(`${RESULTS}.columns.reference`),
      }),
    ).toBeVisible();
    await expect(
      table.getByRole("columnheader", {
        name: copy(`${RESULTS}.columns.clientName`),
      }),
    ).toBeVisible();
    await expect(
      table.getByRole("columnheader", {
        name: copy(`${RESULTS}.columns.dateOfBirth`),
      }),
    ).toBeVisible();
    await expect(
      table.getByRole("columnheader", {
        name: copy(`${RESULTS}.columns.dateSubmitted`),
      }),
    ).toBeVisible();
    await expect(
      table.getByRole("columnheader", {
        name: copy(`${RESULTS}.columns.firmNameAndNumber`),
      }),
    ).toBeVisible();
    await expect(
      table.getByRole("columnheader", {
        name: copy(`${RESULTS}.columns.status`),
      }),
    ).toBeVisible();

    await checkAccessibility();
  });

  test("renders at least one result row", async ({ page }) => {
    const table = page.getByRole("table");
    const rows = table.getByRole("row");

    await expect(rows).toHaveCount(2);
  });

  test("renders the merits decision as a tag", async ({ page }) => {
    const firstDataRow = page.getByRole("table").getByRole("row").nth(1);

    await expect(
      firstDataRow.locator(".govuk-tag", {
        hasText: copy("common.meritsDecision.granted"),
      }),
    ).toBeVisible();
  });

  test("renders reference as a link to select the case", async ({ page }) => {
    const firstDataRow = page.getByRole("table").getByRole("row").nth(1);
    const referenceLink = firstDataRow.getByRole("link");

    await expect(referenceLink).toBeVisible();
    await expect(referenceLink).toHaveAttribute(
      "href",
      /\/claim\/results\/select\/.+/,
    );
  });

  test("does not render an error summary when results load normally", async ({
    page,
  }) => {
    await expect(
      page.getByRole("heading", { name: copy("common.errorSummaryTitle") }),
    ).toHaveCount(0);
  });

  test("renders an error summary when the selected case is not in the search results", async ({
    page,
    checkAccessibility,
  }) => {
    await page.goto("/claim/results/select/INQ-NOT-IN-RESULTS");

    await expect(page).toHaveURL(/\/claim\/results\?selectionError=true$/);
    await expect(
      page.getByRole("heading", { name: copy("common.errorSummaryTitle") }),
    ).toBeVisible();
    await expect(
      page.getByText(copy("forms.caseSearch.errors.SELECTION_FAILED")),
    ).toBeVisible();
    await expect(page.getByRole("table").getByRole("row")).toHaveCount(2);

    await checkAccessibility();
  });

  test("allows the case to be selected again after a failed selection", async ({
    page,
  }) => {
    await page.goto("/claim/results/select/INQ-NOT-IN-RESULTS");
    await page
      .getByRole("table")
      .getByRole("row")
      .nth(1)
      .getByRole("link")
      .click();

    await expect(page).toHaveURL("/claim/type");
  });
});
