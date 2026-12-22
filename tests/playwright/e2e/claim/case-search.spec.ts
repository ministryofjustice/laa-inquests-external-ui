import { test, expect } from "../../fixtures/index.js";
import { copy, pageTitle } from "#tests/playwright/utils/copy.js";

const CASE_SEARCH = "pages.claim.caseSearch";
const CASE_SEARCH_ERRORS = "forms.caseSearch.errors";

test.describe("Claim - case search", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/claim/search");
  });

  test("renders back link to claim declaration", async ({
    page,
    checkAccessibility,
  }) => {
    const backLink = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });

    await expect(backLink).toBeVisible();
    await expect(backLink).toHaveAttribute("href", "/claim");

    await checkAccessibility();
  });

  test("renders page heading", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${CASE_SEARCH}.title`),
      }),
    ).toBeVisible();
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await expect(page).toHaveTitle(pageTitle(copy(`${CASE_SEARCH}.title`)));
  });

  test("renders case reference input with label", async ({ page }) => {
    const form = page.getByTestId("case-search-form");

    await expect(form).toBeVisible();
    await expect(
      form.getByLabel(copy(`${CASE_SEARCH}.caseReferenceLabel`)),
    ).toBeVisible();
  });

  test("renders continue button to the right of the input", async ({
    page,
  }) => {
    const form = page.getByTestId("case-search-form");
    const continueButton = form.getByRole("button", {
      name: copy("common.continue"),
    });

    await expect(continueButton).toBeVisible();
    await expect(continueButton).toHaveAttribute("type", "submit");
  });

  test("shows validation error when submitted with empty case reference", async ({
    page,
  }) => {
    const form = page.getByTestId("case-search-form");

    await form.getByRole("button", { name: copy("common.continue") }).click();

    const expectedError = copy(`${CASE_SEARCH_ERRORS}.MISSING_CASE_REFERENCE`);
    const summaryLink = page.getByRole("link", { name: expectedError });

    await expect(summaryLink).toBeVisible();
    await expect(summaryLink).toHaveAttribute("href", "#laa-reference");
    await expect(form.locator("#laa-reference-error")).toContainText(
      expectedError,
    );
  });

  test("accepts the new application reference field", async ({ page }) => {
    const form = page.getByTestId("case-search-form");
    const input = form.getByLabel(copy(`${CASE_SEARCH}.caseReferenceLabel`));

    await input.fill("INQ-YYY-001");
    await expect(input).toHaveAttribute("name", "laa-reference");
    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/results");
    await expect(page.getByRole("link", { name: "INQ-YYY-001" })).toBeVisible();
  });

  test("submits form when case reference is provided and redirects to results", async ({
    page,
  }) => {
    const form = page.getByTestId("case-search-form");

    await form
      .getByLabel(copy(`${CASE_SEARCH}.caseReferenceLabel`))
      .fill("ABC-12345");
    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/results");
  });

  test("shows no results when matched case has ineligible status", async ({
    page,
  }) => {
    const form = page.getByTestId("case-search-form");

    await form
      .getByLabel(copy(`${CASE_SEARCH}.caseReferenceLabel`))
      .fill("force-ineligible");
    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/results");
    await expect(page.getByTestId("no-results-message")).toBeVisible();
    await expect(page.getByRole("table")).not.toBeVisible();
  });
});
