import { test, expect } from "../../fixtures/index.js";
import { copy, pageTitle } from "#tests/playwright/utils/copy.js";
// The declaration error is owned by a shared use case, so it stays in constants for now
import { BEFORE_YOU_START_DECLARATION_ERROR } from "#src/infrastructure/locales/constants.js";

const DECLARATION = "pages.claim.declaration";
const confirmLabel = (): string => copy(`${DECLARATION}.confirmLabel`);
const startLabel = (): string => copy(`${DECLARATION}.startButton`);

test.describe("Claim - declaration", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/claim");
  });

  test("renders back link to start page", async ({
    page,
    checkAccessibility,
  }) => {
    const backLink = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });

    await expect(backLink).toBeVisible();
    await expect(backLink).toHaveAttribute("href", "/");

    await checkAccessibility();
  });

  test("renders page heading", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${DECLARATION}.heading`),
      }),
    ).toBeVisible();
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await expect(page).toHaveTitle(pageTitle(copy(`${DECLARATION}.heading`)));
  });

  test("renders what the provider needs before starting", async ({ page }) => {
    await expect(
      page.getByText(copy(`${DECLARATION}.saveWarning`)),
    ).toBeVisible();
    await expect(page.getByText(copy(`${DECLARATION}.intro`))).toBeVisible();
    for (const need of ["legalAidReference", "workDetails", "evidence"]) {
      await expect(
        page.getByText(copy(`${DECLARATION}.needs.${need}`)),
      ).toBeVisible();
    }
  });

  test("renders the warning the provider confirms by submitting", async ({
    page,
  }) => {
    const warning = page.locator(".govuk-warning-text");

    await expect(warning).toContainText(copy(`${DECLARATION}.warning.intro`));
    for (const item of ["accounted", "evidenced", "authorised"]) {
      await expect(warning).toContainText(
        copy(`${DECLARATION}.warning.${item}`),
      );
    }
    await expect(warning.locator(".govuk-visually-hidden")).toHaveText(
      copy("common.warning"),
    );
  });

  test("renders claim declaration form", async ({ page }) => {
    const form = page.getByTestId("claim-declaration-form");

    await expect(form).toBeVisible();
  });

  test("renders start button", async ({ page }) => {
    const form = page.getByTestId("claim-declaration-form");
    const startButton = form.getByRole("button", { name: startLabel() });

    await expect(startButton).toBeVisible();
    await expect(startButton).toContainClass("govuk-button--start");
  });

  test("shows validation error when submitted without checking the declaration", async ({
    page,
  }) => {
    const form = page.getByTestId("claim-declaration-form");

    await form.getByRole("button", { name: startLabel() }).click();

    const errorSummary = page.getByRole("alert");
    await expect(errorSummary).toBeVisible();
    await expect(errorSummary).toContainText(
      BEFORE_YOU_START_DECLARATION_ERROR,
    );

    const errorMessageElement = form.locator(
      "#claim-declaration-confirmation-error",
    );
    await expect(errorMessageElement).toBeVisible();
    await expect(errorMessageElement).toContainText(
      BEFORE_YOU_START_DECLARATION_ERROR,
    );
  });

  test("submits form when declaration is checked and redirects to case search", async ({
    page,
  }) => {
    const form = page.getByTestId("claim-declaration-form");

    await form.getByLabel(confirmLabel()).check();
    await form.getByRole("button", { name: startLabel() }).click();

    await expect(page).toHaveURL("/claim/search");
  });

  test("Maintains selection on back navigation from case search", async ({
    page,
  }) => {
    const form = page.getByTestId("claim-declaration-form");

    await form.getByLabel(confirmLabel()).check();
    await form.getByRole("button", { name: startLabel() }).click();

    await expect(page).toHaveURL("/claim/search");

    await page
      .getByRole("link", { name: copy("common.back"), exact: true })
      .click();
    await expect(page).toHaveURL("/claim");

    await expect(form.getByLabel(confirmLabel())).toBeChecked();
  });

  test("clears claim session data so back link on total cost reverts to /claim/type", async ({
    page,
    authorizeStep,
  }) => {
    await authorizeStep("/claim/type");
    await page.goto("/claim/type");
    await page
      .getByLabel(copy("pages.claim.claimType.options.PAYMENT_ON_ACCOUNT"))
      .check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/subtype");
    await page
      .getByLabel(copy("pages.claim.claimSubtype.options.EXPERT_COST"))
      .check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForURL("**/claim/total-cost");

    await page.goto("/claim");
    await authorizeStep("/claim/total-cost");
    await page.goto("/claim/total-cost");

    const backLink = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });
    await expect(backLink).toHaveAttribute("href", "/claim/type");
  });
});
