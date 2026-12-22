import { loginAtStepWithParams } from "#tests/playwright/fixtures/index.js";
import { copy, copyGroup, pageTitle } from "#tests/playwright/utils/copy.js";
import { test, expect } from "../../fixtures/index.js";
import { validateBackButton } from "../../utils/govuk-validators.js";

const OFFICE_ACCOUNTS_ERROR = copyGroup("forms.officeAccounts.errors");

const OFFICE_ACCOUNTS = "pages.apply.officeAccounts";

test.describe("Office accounts", () => {
  test.beforeEach(async ({ page, checkAccessibility }) => {
    await page.goto("/apply/office-accounts");
    await checkAccessibility();
  });

  test("shows offices returned with officeId", async ({ page }) => {
    await loginAtStepWithParams(
      page,
      "/apply/office-accounts",
      "accessToken=OFFICE_ID_RESPONSE",
    );
    await page.goto("/apply/office-accounts");

    await expect(page.getByRole("radio").first()).toHaveValue("A001B");
  });

  test("has the correct page heading", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        name: copy(`${OFFICE_ACCOUNTS}.selectOffice.title`),
      }),
    ).toBeVisible();
    await expect(
      page.getByText(copy(`${OFFICE_ACCOUNTS}.selectOffice.hint`)),
    ).toBeVisible();
    await expect(
      page.getByText(copy(`${OFFICE_ACCOUNTS}.selectOffice.paragraph`)),
    ).toBeVisible();
  });

  test("only shows offices the logged-in user has access to", async ({
    page,
  }) => {
    await expect(
      page.getByText(
        "1 Test Street, Suite 2, London, Greater London, SW1A 1AA",
      ),
    ).toBeVisible();
    await expect(
      page.getByText("2 Test Street, Manchester, M1A 1AA"),
    ).toBeVisible();
    await expect(page.getByText("3 Test Street", { exact: false })).toHaveCount(
      0,
    );
  });

  test("does not render empty address parts for offices with missing address lines", async ({
    page,
  }) => {
    const manchesterOffice = page.getByText(
      "2 Test Street, Manchester, M1A 1AA",
    );

    await expect(manchesterOffice).toBeVisible();
    await expect(manchesterOffice).not.toContainText(", ,");
  });

  test("prefixes office addresses with the firm name from the default login", async ({
    page,
  }) => {
    await expect(
      page.getByRole("radio", {
        name: "Test Firm, 1 Test Street, Suite 2, London, Greater London, SW1A 1AA",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("radio", {
        name: "Test Firm, 2 Test Street, Manchester, M1A 1AA",
      }),
    ).toBeVisible();
  });

  test("has a back link to the apply declaration page", async ({ page }) => {
    await validateBackButton(page, "/apply");
  });

  test("clicking continue redirects to the client name and date of birth page", async ({
    page,
  }) => {
    await page.getByRole("radio").first().check();
    await page.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL(/\/apply\/client-details\/name-and-dob$/);
  });

  test("keeps the selected office checked when returning to the page", async ({
    page,
  }) => {
    const manchesterOffice = page.getByRole("radio", {
      name: /2 Test Street, Manchester/,
    });
    await manchesterOffice.check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await expect(page).toHaveURL(/\/apply\/client-details\/name-and-dob$/);

    await page
      .getByRole("link", { name: copy("common.back"), exact: true })
      .click();

    await expect(page).toHaveURL(/\/apply\/office-accounts$/);
    await expect(manchesterOffice).toBeChecked();
  });

  test("shows a validation error when no office is selected", async ({
    page,
    checkAccessibility,
  }) => {
    await page.getByRole("button", { name: copy("common.continue") }).click();

    await expect(page).toHaveURL(/\/apply\/office-accounts$/);
    const errorSummary = page.locator(".govuk-error-summary");
    await expect(errorSummary).toBeVisible();
    await expect(
      errorSummary.getByRole("link", {
        name: OFFICE_ACCOUNTS_ERROR.NO_OFFICE_SELECTED,
      }),
    ).toHaveAttribute("href", "#office-accounts");
    await expect(page.locator("#office-accounts-error")).toContainText(
      OFFICE_ACCOUNTS_ERROR.NO_OFFICE_SELECTED,
    );
    await expect(page.getByRole("radio")).toHaveCount(2);

    await checkAccessibility();
  });

  test.describe("when the logged-in user has no office accounts", () => {
    test("it shows an interruption panel", async ({
      page,
      checkAccessibility,
    }) => {
      await loginAtStepWithParams(
        page,
        "/apply/office-accounts",
        "officeAccounts=",
      );

      await page.goto("/apply/office-accounts");
      await page.waitForURL("/apply/office-accounts");
      await checkAccessibility();

      const panel = page.locator(".govuk-panel--interruption");
      await expect(panel).toBeVisible();
      await expect(
        panel.getByRole("heading", {
          level: 1,
          name: copy(`${OFFICE_ACCOUNTS}.noOffices.title`),
        }),
      ).toBeVisible();
      await expect(panel).toContainText(
        copy(`${OFFICE_ACCOUNTS}.noOffices.body`),
      );
      await expect(page).toHaveTitle(
        pageTitle(copy(`${OFFICE_ACCOUNTS}.noOffices.title`)),
      );
      await expect(page.getByRole("radio")).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: copy("common.continue") }),
      ).toHaveCount(0);

      await panel
        .getByRole("link", {
          name: copy(`${OFFICE_ACCOUNTS}.noOffices.returnLink`),
        })
        .click();
      await expect(page).toHaveURL(/\/$/);

      // Restore the default session so later tests aren't affected by this override.
      await page.goto("/auth/test-login");
      await page.waitForURL("/");
    });
  });

  test("the return link redirects to the homepage when the user has multiple roles", async ({
    page,
    checkAccessibility,
  }) => {
    await loginAtStepWithParams(
      page,
      "/apply/office-accounts",
      "officeAccounts=",
    );

    await page.goto("/apply/office-accounts");
    await checkAccessibility();

    const panel = page.locator(".govuk-panel--interruption");
    await expect(panel).toBeVisible();
    await panel
      .getByRole("link", {
        name: copy(`${OFFICE_ACCOUNTS}.noOffices.returnLink`),
      })
      .click();
    await expect(page).toHaveURL(/\/$/);

    // Restore the default session so later tests aren't affected by this override.
    await page.goto("/auth/test-login");
    await page.waitForURL("/");
  });

  test("the return link redirects to silas when the user has only application user role", async ({
    page,
    checkAccessibility,
  }) => {
    await loginAtStepWithParams(
      page,
      "/apply/office-accounts",
      "role=application&officeAccounts=",
    );

    await page.goto("/apply/office-accounts");
    await checkAccessibility();

    const panel = page.locator(".govuk-panel--interruption");
    await expect(panel).toBeVisible();
    const returnLink = panel
      .getByRole("link", {
        name: copy(`${OFFICE_ACCOUNTS}.noOffices.returnLink`),
      })
      .getAttribute("href");
    await expect(returnLink).resolves.toContain(
      "your-legal-aid-services.service.justice.gov.uk/home",
    );

    // Restore the default session so later tests aren't affected by this override.
    await page.goto("/auth/test-login");
    await page.waitForURL("/");
  });
});
