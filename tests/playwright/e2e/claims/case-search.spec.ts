import { test, expect } from "../../fixtures/index.js";
import { copy } from "#tests/playwright/utils/copy.js";

test.describe("Claim - case search", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/claim/search");
  });

  test("renders back link to claim declaration", async ({
    page,
    checkAccessibility,
  }) => {
    const backLink = page.getByRole("link", { name: "Back", exact: true });

    await expect(backLink).toBeVisible();
    await expect(backLink).toHaveAttribute("href", "/claim");

    await checkAccessibility();
  });

  test("renders page heading", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Which certificate do you want to make a claim against?",
      }),
    ).toBeVisible();
  });

  test("renders case reference input with label", async ({ page }) => {
    const form = page.getByTestId("case-search-form");

    await expect(form).toBeVisible();
    await expect(
      form.getByLabel("Enter the case reference number"),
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

    await expect(page.getByText("Case reference is required")).toBeVisible();
  });

  test("submits form when case reference is provided and redirects to results", async ({
    page,
  }) => {
    const form = page.getByTestId("case-search-form");

    await form.getByLabel("Enter the case reference number").fill("ABC-12345");
    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/results");
  });

  test("shows no results when matched case has ineligible status", async ({
    page,
  }) => {
    const form = page.getByTestId("case-search-form");

    await form
      .getByLabel("Enter the case reference number")
      .fill("force-ineligible");
    await form.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL("/claim/results");
    await expect(page.getByTestId("no-results-message")).toBeVisible();
    await expect(page.getByRole("table")).not.toBeVisible();
  });
});
