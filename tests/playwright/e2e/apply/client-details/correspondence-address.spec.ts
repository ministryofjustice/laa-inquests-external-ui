import { test, expect } from "../../../fixtures/index.js";
import { getAndUpdateFormFields } from "#tests/playwright/fixtures/pages/Apply.js";
import {
  HOME_ADDRESS_MAX_LENGTH,
  HOME_ADDRESS_MIN_LENGTH,
  HOME_COUNTY_MAX_LENGTH,
  HOME_COUNTY_MIN_LENGTH,
  HOME_POSTCODE_MAX_LENGTH,
  HOME_POSTCODE_MIN_LENGTH,
} from "#src/infrastructure/locales/constants.js";
import { copy, copyGroup, pageTitle } from "#tests/playwright/utils/copy.js";

const CLIENT_DETAILS_ERROR = copyGroup("forms.clientDetails.errors");
const ERRORS = "forms.clientDetails.errors";
const ADDRESS = "pages.apply.clientDetails.address";
const CORRESPONDENCE_ADDRESS =
  "pages.apply.clientDetails.correspondenceAddress";

const validCorrespondenceAddress = {
  "Address line 1": "4 Privet Drive",
  "Address line 2 (optional)": "Little Whinging",
  "Town or city": "Little Whinging",
  "County (optional)": "Surrey",
  Postcode: "SW1A 1AA",
};

const addressLengthLimits = {
  min: HOME_ADDRESS_MIN_LENGTH,
  max: HOME_ADDRESS_MAX_LENGTH,
};
const countyLengthLimits = {
  min: HOME_COUNTY_MIN_LENGTH,
  max: HOME_COUNTY_MAX_LENGTH,
};
const postcodeLengthLimits = {
  min: HOME_POSTCODE_MIN_LENGTH,
  max: HOME_POSTCODE_MAX_LENGTH,
};

const expectedCorrespondenceAddressErrors = {
  addressLine1MinMax: copy(
    `${ERRORS}.CORRESPONDENCE_ADDRESS_LINE_1_MIN_MAX_LENGTH`,
    addressLengthLimits,
  ),
  addressLine1RequiresAlphanumeric: copy(
    `${ERRORS}.CORRESPONDENCE_ADDRESS_LINE_1_REQUIRES_ALPHANUMERIC_CHARACTER`,
  ),
  addressLine1InvalidCharacters: copy(
    `${ERRORS}.CORRESPONDENCE_ADDRESS_LINE_1_INVALID_CHARACTERS`,
  ),
  addressLine2MinMax: copy(
    `${ERRORS}.CORRESPONDENCE_ADDRESS_LINE_2_MIN_MAX_LENGTH`,
    addressLengthLimits,
  ),
  addressLine2InvalidCharacters: copy(
    `${ERRORS}.CORRESPONDENCE_ADDRESS_LINE_2_INVALID_CHARACTERS`,
  ),
  townOrCityMinMax: copy(
    `${ERRORS}.CORRESPONDENCE_TOWN_OR_CITY_MIN_MAX_LENGTH`,
    addressLengthLimits,
  ),
  townOrCityInvalidCharacters: copy(
    `${ERRORS}.CORRESPONDENCE_TOWN_OR_CITY_INVALID_CHARACTERS`,
  ),
  countyMinMax: copy(
    `${ERRORS}.CORRESPONDENCE_COUNTY_MIN_MAX_LENGTH`,
    countyLengthLimits,
  ),
  countyInvalidCharacters: copy(
    `${ERRORS}.CORRESPONDENCE_COUNTY_INVALID_CHARACTERS`,
  ),
  postcodeMinMax: copy(
    `${ERRORS}.CORRESPONDENCE_POSTCODE_MIN_MAX_LENGTH`,
    postcodeLengthLimits,
  ),
  postcodeInvalidCharacters: copy(
    `${ERRORS}.CORRESPONDENCE_POSTCODE_INVALID_CHARACTERS`,
  ),
};

test.describe("Client details - correspondence address", () => {
  test("renders correspondence address form with expected title and fields", async ({
    page,
    checkAccessibility,
  }) => {
    await page.goto("/apply/client-details/correspondence-address");

    const backButton = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });
    const heading = page.getByRole("heading", {
      level: 1,
      name: copy(`${CORRESPONDENCE_ADDRESS}.heading`),
    });

    const form = page.getByTestId("correspondence-address-form");
    const addressLine1 = form.getByLabel(copy(`${ADDRESS}.line1Label`));
    const addressLine2 = form.getByLabel(copy(`${ADDRESS}.line2Label`));
    const townOrCity = form.getByLabel(copy(`${ADDRESS}.townOrCityLabel`));
    const county = form.getByLabel(copy(`${ADDRESS}.countyLabel`));
    const postcode = form.getByLabel(copy(`${ADDRESS}.postcodeLabel`));
    const continueButton = form.getByRole("button");

    await expect(page).toHaveTitle(
      pageTitle(copy(`${CORRESPONDENCE_ADDRESS}.heading`)),
    );
    await expect(backButton).toBeVisible();
    await expect(heading).toBeVisible();
    await expect(form).toBeVisible();
    await expect(addressLine1).toBeVisible();
    await expect(addressLine2).toBeVisible();
    await expect(townOrCity).toBeVisible();
    await expect(county).toBeVisible();
    await expect(postcode).toBeVisible();
    await expect(
      form.getByText(copy(`${CORRESPONDENCE_ADDRESS}.postcodeHint`)),
    ).toBeVisible();
    await expect(
      form.getByLabel(
        copy("pages.apply.clientDetails.homeAddress.noFixedAbodeLabel"),
      ),
    ).toHaveCount(0);
    await expect(continueButton).toHaveText(copy("common.continue"));

    await checkAccessibility();
  });

  test("continues to correspondence recipient page with valid correspondence address", async ({
    page,
  }) => {
    await page.goto("/apply/client-details/correspondence-address");

    await getAndUpdateFormFields(page, validCorrespondenceAddress);

    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForLoadState("domcontentloaded");

    await expect(page.url()).toContain(
      "/apply/client-details/correspondence-recipient",
    );
  });

  test("continues when valid minimum length correspondence values are entered", async ({
    page,
  }) => {
    await page.goto("/apply/client-details/correspondence-address");

    await getAndUpdateFormFields(page, {
      "Address line 1": "1A",
      "Town or city": "Ly",
      "County (optional)": "Ayr",
      Postcode: "A1 1A",
    });

    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForLoadState("domcontentloaded");

    await expect(page.url()).toContain(
      "/apply/client-details/correspondence-recipient",
    );
  });

  test("continues when postcode is entered in lowercase and stores it in uppercase", async ({
    page,
  }) => {
    await page.goto("/apply/client-details/correspondence-address");

    await getAndUpdateFormFields(page, {
      ...validCorrespondenceAddress,
      Postcode: "sw1a 1aa",
    });

    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForLoadState("domcontentloaded");

    await expect(page.url()).toContain(
      "/apply/client-details/correspondence-recipient",
    );

    await page.goto("/apply/client-details/correspondence-address");
    await expect(page.getByLabel("Postcode")).toHaveValue("SW1A 1AA");
  });

  test.describe("render validation errors", () => {
    test("if address line 1 is missing", async ({ page }) => {
      await page.goto("/apply/client-details/correspondence-address");
      const form = page.getByTestId("correspondence-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        "Town or city": "London",
        Postcode: "SW1A 1AA",
      });

      await form.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        CLIENT_DETAILS_ERROR.MISSING_CORRESPONDENCE_ADDRESS_LINE_1,
      );

      const errorMessageElement = form.locator(
        "#correspondence-address-line-1-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        CLIENT_DETAILS_ERROR.MISSING_CORRESPONDENCE_ADDRESS_LINE_1,
      );
    });

    test("if address line 1 is less than 2 characters", async ({ page }) => {
      await page.goto("/apply/client-details/correspondence-address");
      const form = page.getByTestId("correspondence-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validCorrespondenceAddress,
        "Address line 1": "A",
      });

      await form.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedCorrespondenceAddressErrors.addressLine1MinMax,
      );

      const errorMessageElement = form.locator(
        "#correspondence-address-line-1-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedCorrespondenceAddressErrors.addressLine1MinMax,
      );
    });

    test("if address line 1 does not contain an alphanumeric character", async ({
      page,
    }) => {
      await page.goto("/apply/client-details/correspondence-address");
      const form = page.getByTestId("correspondence-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validCorrespondenceAddress,
        "Address line 1": "---",
      });

      await form.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedCorrespondenceAddressErrors.addressLine1RequiresAlphanumeric,
      );

      const errorMessageElement = form.locator(
        "#correspondence-address-line-1-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedCorrespondenceAddressErrors.addressLine1RequiresAlphanumeric,
      );
    });

    test("if address line 1 contains invalid characters", async ({ page }) => {
      await page.goto("/apply/client-details/correspondence-address");
      const form = page.getByTestId("correspondence-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validCorrespondenceAddress,
        "Address line 1": "Flat 1@",
      });

      await form.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedCorrespondenceAddressErrors.addressLine1InvalidCharacters,
      );

      const errorMessageElement = form.locator(
        "#correspondence-address-line-1-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedCorrespondenceAddressErrors.addressLine1InvalidCharacters,
      );
    });

    test("if address line 2 is less than 2 characters when populated", async ({
      page,
    }) => {
      await page.goto("/apply/client-details/correspondence-address");
      const form = page.getByTestId("correspondence-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validCorrespondenceAddress,
        "Address line 2 (optional)": "A",
      });

      await form.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedCorrespondenceAddressErrors.addressLine2MinMax,
      );

      const errorMessageElement = form.locator(
        "#correspondence-address-line-2-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedCorrespondenceAddressErrors.addressLine2MinMax,
      );
    });

    test("if address line 2 contains invalid characters", async ({ page }) => {
      await page.goto("/apply/client-details/correspondence-address");
      const form = page.getByTestId("correspondence-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validCorrespondenceAddress,
        "Address line 2 (optional)": "Flat 1@",
      });

      await form.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedCorrespondenceAddressErrors.addressLine2InvalidCharacters,
      );

      const errorMessageElement = form.locator(
        "#correspondence-address-line-2-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedCorrespondenceAddressErrors.addressLine2InvalidCharacters,
      );
    });

    test("if town or city is missing", async ({ page }) => {
      await page.goto("/apply/client-details/correspondence-address");
      const form = page.getByTestId("correspondence-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        "Address line 1": "1 Acacia Avenue",
        Postcode: "SW1A 1AA",
      });

      await form.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        CLIENT_DETAILS_ERROR.MISSING_CORRESPONDENCE_TOWN_OR_CITY,
      );

      const errorMessageElement = form.locator(
        "#correspondence-town-or-city-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        CLIENT_DETAILS_ERROR.MISSING_CORRESPONDENCE_TOWN_OR_CITY,
      );
    });

    test("if town or city contains invalid characters", async ({ page }) => {
      await page.goto("/apply/client-details/correspondence-address");
      const form = page.getByTestId("correspondence-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validCorrespondenceAddress,
        "Town or city": "London2",
      });

      await form.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedCorrespondenceAddressErrors.townOrCityInvalidCharacters,
      );

      const errorMessageElement = form.locator(
        "#correspondence-town-or-city-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedCorrespondenceAddressErrors.townOrCityInvalidCharacters,
      );
    });

    test("if town or city exceeds max character length", async ({ page }) => {
      await page.goto("/apply/client-details/correspondence-address");
      const form = page.getByTestId("correspondence-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validCorrespondenceAddress,
        "Town or city": "a".repeat(101),
      });

      await form.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedCorrespondenceAddressErrors.townOrCityMinMax,
      );

      const errorMessageElement = form.locator(
        "#correspondence-town-or-city-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedCorrespondenceAddressErrors.townOrCityMinMax,
      );
    });

    test("if county is less than 3 characters when populated", async ({
      page,
    }) => {
      await page.goto("/apply/client-details/correspondence-address");
      const form = page.getByTestId("correspondence-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validCorrespondenceAddress,
        "County (optional)": "AB",
      });

      await form.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedCorrespondenceAddressErrors.countyMinMax,
      );

      const errorMessageElement = form.locator("#correspondence-county-error");
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedCorrespondenceAddressErrors.countyMinMax,
      );
    });

    test("if county contains invalid characters", async ({ page }) => {
      await page.goto("/apply/client-details/correspondence-address");
      const form = page.getByTestId("correspondence-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validCorrespondenceAddress,
        "County (optional)": "Surrey2",
      });

      await form.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForLoadState("domcontentloaded");

      const errorMessageElement = form.locator("#correspondence-county-error");
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedCorrespondenceAddressErrors.countyInvalidCharacters,
      );
    });

    test("if postcode is missing", async ({ page }) => {
      await page.goto("/apply/client-details/correspondence-address");
      const form = page.getByTestId("correspondence-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        "Address line 1": "1 Acacia Avenue",
        "Town or city": "London",
      });

      await form.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        CLIENT_DETAILS_ERROR.MISSING_CORRESPONDENCE_POSTCODE,
      );

      const errorMessageElement = form.locator(
        "#correspondence-postcode-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        CLIENT_DETAILS_ERROR.MISSING_CORRESPONDENCE_POSTCODE,
      );
    });

    test("if postcode contains invalid characters", async ({ page }) => {
      await page.goto("/apply/client-details/correspondence-address");
      const form = page.getByTestId("correspondence-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validCorrespondenceAddress,
        Postcode: "SW1A-1AA",
      });

      await form.getByRole("button", { name: copy("common.continue") }).click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedCorrespondenceAddressErrors.postcodeInvalidCharacters,
      );

      const errorMessageElement = form.locator(
        "#correspondence-postcode-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedCorrespondenceAddressErrors.postcodeInvalidCharacters,
      );
    });
  });
});
