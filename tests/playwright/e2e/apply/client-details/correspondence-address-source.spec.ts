import { test, expect } from "../../../fixtures/index.js";
import { getAndUpdateFormFields } from "#tests/playwright/fixtures/pages/Apply.js";
import { copy, copyGroup, pageTitle } from "#tests/playwright/utils/copy.js";

const CLIENT_DETAILS_ERROR = copyGroup("forms.clientDetails.errors");
const SOURCE = "pages.apply.clientDetails.correspondenceAddressSource";

test.describe("Client details - correspondence address source", () => {
  test("renders source page with title, guidance, options and hint", async ({
    page,
    checkAccessibility,
  }) => {
    await page.goto("/apply/client-details/correspondence-address-source");

    const backButton = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });
    const heading = page.getByRole("heading", {
      level: 1,
      name: copy(`${SOURCE}.heading`),
    });
    const guidance = page.getByText(copy(`${SOURCE}.hint`));

    const form = page.getByTestId("correspondence-address-source-form");
    const homeAddress = form.getByLabel(copy(`${SOURCE}.homeAddressLabel`));
    const anotherAddress = form.getByLabel(
      copy(`${SOURCE}.specifiedAddressLabel`),
    );
    const officeAddress = form.getByLabel(
      copy(`${SOURCE}.providerAddressLabel`),
    );
    const officeHint = form.getByText(copy(`${SOURCE}.providerAddressHint`));
    const continueButton = form.getByRole("button");

    await expect(page).toHaveTitle(pageTitle(copy(`${SOURCE}.heading`)));
    await expect(backButton).toBeVisible();
    await expect(heading).toBeVisible();
    await expect(guidance).toBeVisible();
    await expect(form).toBeVisible();
    await expect(homeAddress).toBeVisible();
    await expect(anotherAddress).toBeVisible();
    await expect(officeAddress).toBeVisible();
    await expect(officeHint).toBeVisible();
    await expect(continueButton).toHaveText(copy("common.continue"));

    await checkAccessibility();
  });

  test("shows validation error when no option is selected", async ({
    page,
  }) => {
    await page.goto("/apply/client-details/correspondence-address-source");
    const errorSummary = await page.getByRole("alert");
    await expect(errorSummary).not.toBeVisible();

    const form = page.getByTestId("correspondence-address-source-form");
    await form.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForLoadState("domcontentloaded");

    await expect(errorSummary).toBeVisible();
    await expect(errorSummary).toContainText(
      CLIENT_DETAILS_ERROR.CORRESPONDENCE_ADDRESS_SOURCE_NOT_SELECTED,
    );
    await expect(
      form.locator("#correspondence-address-source-error"),
    ).toBeVisible();
  });

  test("continues to correspondence address form when another UK address is selected", async ({
    page,
  }) => {
    await page.goto("/apply/client-details/correspondence-address-source");

    await page.getByLabel(copy(`${SOURCE}.specifiedAddressLabel`)).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForLoadState("domcontentloaded");

    await expect(page.url()).toContain(
      "/apply/client-details/correspondence-address",
    );
  });

  test("continues to correspondence recipient page when office address is selected", async ({
    page,
  }) => {
    await page.goto("/apply/client-details/correspondence-address-source");

    await page.getByLabel(copy(`${SOURCE}.providerAddressLabel`)).check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForLoadState("domcontentloaded");

    await expect(page.url()).toContain(
      "/apply/client-details/correspondence-recipient",
    );
  });

  test("shows an error when home address is selected after no fixed abode was chosen", async ({
    page,
  }) => {
    await page.goto("/apply/client-details/home-address");
    const errorSummary = await page.getByRole("alert");
    await expect(errorSummary).not.toBeVisible();

    await page
      .getByLabel(
        copy("pages.apply.clientDetails.homeAddress.noFixedAbodeLabel"),
      )
      .check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForLoadState("domcontentloaded");

    await expect(page.url()).toContain(
      "/apply/client-details/correspondence-address-source",
    );

    await getAndUpdateFormFields(page, {
      [copy(`${SOURCE}.homeAddressLabel`)]: "",
    });

    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForLoadState("domcontentloaded");

    await expect(errorSummary).toBeVisible();
    await expect(errorSummary).toContainText(copy("common.errorSummaryTitle"));
    await expect(errorSummary).toContainText(
      CLIENT_DETAILS_ERROR.INVALID_CORRESPONDENCE_SOURCE_FOR_NO_FIXED_ABODE,
    );

    const form = page.getByTestId("correspondence-address-source-form");
    await expect(
      form.locator("#correspondence-address-source-error"),
    ).toBeVisible();
    await expect(form).toContainText(
      CLIENT_DETAILS_ERROR.INVALID_CORRESPONDENCE_SOURCE_FOR_NO_FIXED_ABODE,
    );
  });
});
