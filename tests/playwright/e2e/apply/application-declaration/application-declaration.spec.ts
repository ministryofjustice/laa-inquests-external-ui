import { test, expect } from "../../../fixtures/index.js";
import { copy, pageTitle } from "../../../utils/copy.js";
// Copy owned by a use case; moving it to en.json is deferred to the use-case codes ticket
import { BEFORE_YOU_START_DECLARATION_ERROR } from "#src/infrastructure/locales/constants.js";

const DECLARATION = "pages.apply.applicationDeclaration";
const CONFIRM_LABEL = "pages.apply.declaration.confirmLabel";

test.describe("Application - declaration", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/apply");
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
    await expect(page).toHaveTitle(pageTitle(copy(`${DECLARATION}.heading`)));
  });

  test("renders application declaration form", async ({ page }) => {
    const form = page.getByTestId("application-declaration-form");

    await expect(form).toBeVisible();
  });

  test("renders what the provider needs before starting", async ({ page }) => {
    for (const key of [
      "cannotSave",
      "needFollowing",
      "clientDetails",
      "deceasedDetails",
      "coronerInformation",
      "coronerCorrespondence",
      "matterType",
      "civilContract",
    ]) {
      await expect(page.getByText(copy(`${DECLARATION}.${key}`))).toBeVisible();
    }
  });

  test("renders declaration subheader, copy text and back button", async ({
    page,
    checkAccessibility,
  }) => {
    page.goto("/apply");
    const declarationHeading = await page.getByRole("heading", {
      level: 1,
      name: copy(`${DECLARATION}.heading`),
    });

    const declarationCopy = page.getByText(copy(`${DECLARATION}.confirmIntro`));
    const representationDeclaration = await page
      .getByRole("list")
      .getByText(copy(`${DECLARATION}.confirmAuthorised`));
    const clientDeclaration = await page
      .getByRole("list")
      .getByText(copy(`${DECLARATION}.confirmGoThroughWithClient`));
    const correctDeclaration = await page
      .getByRole("list")
      .getByText(copy(`${DECLARATION}.confirmTrueAndComplete`));

    const backButton = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });

    await expect(declarationHeading).toBeVisible();
    await expect(declarationCopy).toBeVisible();
    await expect(representationDeclaration).toBeVisible();
    await expect(clientDeclaration).toBeVisible();
    await expect(correctDeclaration).toBeVisible();

    await expect(backButton).toBeVisible();
    await expect(backButton).toHaveAttribute("href", "/");

    await checkAccessibility();
  });

  test("renders start button", async ({ page }) => {
    const form = page.getByTestId("application-declaration-form");
    const startButton = form.getByRole("button", {
      name: copy(`${DECLARATION}.startButton`),
    });

    await expect(startButton).toBeVisible();
    await expect(startButton).toContainClass("govuk-button--start");
  });

  test("shows validation error when submitted without checking the declaration", async ({
    page,
  }) => {
    const form = page.getByTestId("application-declaration-form");

    await form
      .getByRole("button", { name: copy(`${DECLARATION}.startButton`) })
      .click();

    const errorSummary = page.getByRole("alert");
    await expect(errorSummary).toBeVisible();
    await expect(errorSummary).toContainText(copy("common.errorSummaryTitle"));
    await expect(errorSummary).toContainText(
      BEFORE_YOU_START_DECLARATION_ERROR,
    );

    const errorMessageElement = form.locator(
      "#application-declaration-confirmation-error",
    );
    await expect(errorMessageElement).toBeVisible();
    await expect(errorMessageElement).toContainText(
      BEFORE_YOU_START_DECLARATION_ERROR,
    );
  });

  test("submits form when declaration is checked and redirects to office accounts", async ({
    page,
  }) => {
    const form = page.getByTestId("application-declaration-form");

    await form.getByLabel(copy(CONFIRM_LABEL)).check();
    await form
      .getByRole("button", { name: copy(`${DECLARATION}.startButton`) })
      .click();

    await expect(page).toHaveURL("/apply/office-accounts");
  });

  test("Maintains selection on back navigation from office accounts", async ({
    page,
  }) => {
    const form = page.getByTestId("application-declaration-form");

    await form.getByLabel(copy(CONFIRM_LABEL)).check();
    await form
      .getByRole("button", { name: copy(`${DECLARATION}.startButton`) })
      .click();

    await expect(page).toHaveURL("/apply/office-accounts");

    await page
      .getByRole("link", { name: copy("common.back"), exact: true })
      .click();
    await expect(page).toHaveURL("/apply");

    await expect(form.getByLabel(copy(CONFIRM_LABEL))).toBeChecked();
  });
});
