import { test, expect } from "#tests/playwright/fixtures/index.js";
import { copy, errorTitlePrefix } from "#tests/playwright/utils/copy.js";
import { validateBackButton } from "#tests/playwright/utils/govuk-validators.js";

test.describe("Add interested party (public authority)", () => {
  test("renders interested party (public authority) page with checkboxes and continue button", async ({
    page,
    checkAccessibility,
  }) => {
    await page.goto("/apply/public-authority");
    await validateBackButton(
      page,
      "/apply/deceased-details/further-information",
    );

    const heading = page.getByRole("heading", {
      name: copy("pages.apply.publicAuthority.title"),
    });
    const hint = page.getByText(
      copy("pages.apply.publicAuthority.search.hint"),
    );
    const continueButton = page.getByRole("button", {
      name: copy("common.continue"),
      exact: true,
    });
    const checkboxes = page.getByRole("checkbox");

    await expect(heading).toBeVisible();
    await expect(hint).toBeVisible();
    await expect(continueButton).toBeVisible();

    const checkboxCount = await checkboxes.count();
    expect(checkboxCount).toBeGreaterThan(0);

    await checkAccessibility();
  });

  test("redirects to upload coroner's letter after selecting a single interested party (public authority)", async ({
    page,
  }) => {
    await page.goto("/apply/public-authority");

    const checkboxes = page.getByRole("checkbox");
    await checkboxes.nth(0).check();
    await page
      .getByRole("button", { name: copy("common.continue"), exact: true })
      .click();

    await expect(page).toHaveURL("/apply/upload-coroners-letter");
  });

  test("redirects to upload coroner's letter after selecting multiple interested parties (public authority)", async ({
    page,
  }) => {
    await page.goto("/apply/public-authority");

    const checkboxes = page.getByRole("checkbox");
    await checkboxes.nth(0).check();
    await checkboxes.nth(1).check();
    await page
      .getByRole("button", { name: copy("common.continue"), exact: true })
      .click();

    await expect(page).toHaveURL("/apply/upload-coroners-letter");
  });

  test("renders validation error when no interested party (public authority) is selected", async ({
    page,
  }) => {
    await page.goto("/apply/public-authority");

    await page
      .getByRole("button", { name: copy("common.continue"), exact: true })
      .click();

    const errorMessage = page.getByText(
      copy("forms.publicAuthority.errors.NO_SELECTION"),
      {
        exact: true,
      },
    );
    await expect(errorMessage).toBeVisible();
    await expect(page).toHaveTitle(errorTitlePrefix());
  });
});
