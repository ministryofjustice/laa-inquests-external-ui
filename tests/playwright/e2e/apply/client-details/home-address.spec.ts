import { test, expect } from "../../../fixtures/index.js";
import { getAndUpdateFormFields } from "#tests/playwright/fixtures/pages/Apply.js";
import {
  HOME_ADDRESS_MAX_LENGTH,
  HOME_ADDRESS_MIN_LENGTH,
  HOME_COUNTY_MAX_LENGTH,
  HOME_COUNTY_MIN_LENGTH,
} from "#src/infrastructure/locales/constants.js";
import { copy, copyGroup, pageTitle } from "#tests/playwright/utils/copy.js";

const CLIENT_DETAILS_ERROR = copyGroup("forms.clientDetails.errors");
const ERRORS = "forms.clientDetails.errors";
const ADDRESS = "pages.apply.clientDetails.address";
const HOME_ADDRESS = "pages.apply.clientDetails.homeAddress";

const validHomeAddress = {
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
const expectedHomeAddressErrors = {
  addressLine1MinMax: copy(
    `${ERRORS}.HOME_ADDRESS_LINE_1_MIN_MAX_LENGTH`,
    addressLengthLimits,
  ),
  addressLine1RequiresAlphanumeric: copy(
    `${ERRORS}.HOME_ADDRESS_LINE_1_REQUIRES_ALPHANUMERIC_CHARACTER`,
  ),
  addressLine1InvalidCharacters: copy(
    `${ERRORS}.HOME_ADDRESS_LINE_1_INVALID_CHARACTERS`,
  ),
  addressLine2MinMax: copy(
    `${ERRORS}.HOME_ADDRESS_LINE_2_MIN_MAX_LENGTH`,
    addressLengthLimits,
  ),
  addressLine2InvalidCharacters: copy(
    `${ERRORS}.HOME_ADDRESS_LINE_2_INVALID_CHARACTERS`,
  ),
  townOrCityMinMax: copy(
    `${ERRORS}.HOME_TOWN_OR_CITY_MIN_MAX_LENGTH`,
    addressLengthLimits,
  ),
  townOrCityInvalidCharacters: copy(
    `${ERRORS}.HOME_TOWN_OR_CITY_INVALID_CHARACTERS`,
  ),
  countyMinMax: copy(
    `${ERRORS}.HOME_COUNTY_MIN_MAX_LENGTH`,
    countyLengthLimits,
  ),
  countyInvalidCharacters: copy(`${ERRORS}.HOME_COUNTY_INVALID_CHARACTERS`),
  postcodeInvalid: copy(`${ERRORS}.INVALID_HOME_POSTCODE`),
};

test.describe("Client details - home address", () => {
  test("renders home address page header and back link", async ({
    page,
    checkAccessibility,
  }) => {
    await page.goto("/apply/client-details/home-address");

    const backButton = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });
    const heading = await page.getByRole("heading", {
      level: 1,
      name: copy(`${HOME_ADDRESS}.heading`),
    });

    const addressForm = await page.getByTestId("home-address-form");
    const addressLine1 = addressForm.getByLabel(copy(`${ADDRESS}.line1Label`));
    const addressLine2 = addressForm.getByLabel(copy(`${ADDRESS}.line2Label`));
    const townOrCity = addressForm.getByLabel(
      copy(`${ADDRESS}.townOrCityLabel`),
    );
    const county = addressForm.getByLabel(copy(`${ADDRESS}.countyLabel`));
    const postcode = addressForm.getByLabel(copy(`${ADDRESS}.postcodeLabel`));
    const hasNoFixedAbode = addressForm.getByLabel(
      copy(`${HOME_ADDRESS}.noFixedAbodeLabel`),
    );
    const continueButton = addressForm.getByRole("button");

    await expect(page).toHaveTitle(pageTitle(copy(`${HOME_ADDRESS}.heading`)));
    await expect(heading).toBeVisible();
    await expect(page.getByText(copy(`${HOME_ADDRESS}.hint`))).toBeVisible();
    await expect(backButton).toBeVisible();
    await expect(backButton).toHaveAttribute(
      "href",
      "/apply/client-details/has-prev-application",
    );
    await expect(addressLine1).toBeVisible();
    await expect(addressLine2).toBeVisible();
    await expect(townOrCity).toBeVisible();
    await expect(county).toBeVisible();
    await expect(postcode).toBeVisible();
    await expect(hasNoFixedAbode).toBeVisible();
    await expect(continueButton).toHaveText(copy("common.continue"));
    await expect(continueButton).toHaveAttribute("type", "submit");

    await checkAccessibility();
  });

  test("continues when no fixed abode is selected", async ({ page }) => {
    await page.goto("/apply/client-details/home-address");

    await page.getByLabel("My client has no fixed abode").check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForLoadState("domcontentloaded");

    await expect(page.url()).toContain(
      "/apply/client-details/correspondence-address-source",
    );
  });

  test("continues to previous applications page when valid details are entered", async ({
    page,
  }) => {
    await page.goto("/apply/client-details/home-address");

    await getAndUpdateFormFields(page, validHomeAddress);

    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForLoadState("domcontentloaded");

    await expect(page.url()).toContain(
      "/apply/client-details/correspondence-address-source",
    );
  });

  test("continues when valid minimum length address values are entered", async ({
    page,
  }) => {
    await page.goto("/apply/client-details/home-address");

    await getAndUpdateFormFields(page, {
      "Address line 1": "1A",
      "Town or city": "Ly",
      "County (optional)": "Ayr",
      Postcode: "M1 1AE",
    });

    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForLoadState("domcontentloaded");

    await expect(page.url()).toContain(
      "/apply/client-details/correspondence-address-source",
    );
  });

  test("continues when postcode is entered in lowercase and stores it in uppercase", async ({
    page,
  }) => {
    await page.goto("/apply/client-details/home-address");

    await getAndUpdateFormFields(page, {
      ...validHomeAddress,
      Postcode: "sw1a 1aa",
    });

    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForLoadState("domcontentloaded");

    await expect(page.url()).toContain(
      "/apply/client-details/correspondence-address-source",
    );

    await page.goto("/apply/client-details/home-address");
    await expect(page.getByLabel("Postcode")).toHaveValue("SW1A 1AA");
  });

  test.describe("render validation errors", () => {
    test("if every address field is empty and no fixed abode is not selected", async ({
      page,
    }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = page.getByTestId("home-address-form");
      const errorSummary = page.getByRole("alert");

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();

      const expectedErrors = [
        CLIENT_DETAILS_ERROR.MISSING_HOME_ADDRESS_OR_NO_FIXED_ABODE,
        CLIENT_DETAILS_ERROR.MISSING_HOME_ADDRESS_LINE_1,
        CLIENT_DETAILS_ERROR.MISSING_HOME_TOWN_OR_CITY,
        CLIENT_DETAILS_ERROR.MISSING_HOME_POSTCODE,
      ];

      await expect(errorSummary.getByRole("link")).toHaveText(expectedErrors);
      await expect(
        addressForm.locator("#has-no-fixed-abode-error"),
      ).toContainText(expectedErrors[0]);
      await expect(
        addressForm.locator("#home-address-line-1-error"),
      ).toContainText(expectedErrors[1]);
      await expect(
        addressForm.locator("#home-town-or-city-error"),
      ).toContainText(expectedErrors[2]);
      await expect(addressForm.locator("#home-postcode-error")).toContainText(
        expectedErrors[3],
      );
    });

    test("if address line 1 is missing", async ({ page }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        "Town or city": "London",
        Postcode: "SW1A 1AA",
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        CLIENT_DETAILS_ERROR.MISSING_HOME_ADDRESS_LINE_1,
      );

      const errorMessageElement = addressForm.locator(
        "#home-address-line-1-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        CLIENT_DETAILS_ERROR.MISSING_HOME_ADDRESS_LINE_1,
      );
    });

    test("if address line 1 is less than 2 characters", async ({ page }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validHomeAddress,
        "Address line 1": "A",
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedHomeAddressErrors.addressLine1MinMax,
      );

      const errorMessageElement = addressForm.locator(
        "#home-address-line-1-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedHomeAddressErrors.addressLine1MinMax,
      );
    });

    test("if address line 1 exceeds max character length", async ({ page }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validHomeAddress,
        "Address line 1": "a".repeat(101),
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedHomeAddressErrors.addressLine1MinMax,
      );

      const errorMessageElement = addressForm.locator(
        "#home-address-line-1-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedHomeAddressErrors.addressLine1MinMax,
      );
    });

    test("if address line 1 does not contain an alphanumeric character", async ({
      page,
    }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validHomeAddress,
        "Address line 1": "---",
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedHomeAddressErrors.addressLine1RequiresAlphanumeric,
      );

      const errorMessageElement = addressForm.locator(
        "#home-address-line-1-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedHomeAddressErrors.addressLine1RequiresAlphanumeric,
      );
    });

    test("if address line 1 contains invalid characters", async ({ page }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validHomeAddress,
        "Address line 1": "Flat 1@",
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedHomeAddressErrors.addressLine1InvalidCharacters,
      );

      const errorMessageElement = addressForm.locator(
        "#home-address-line-1-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedHomeAddressErrors.addressLine1InvalidCharacters,
      );
    });

    test("if address line 2 is less than 2 characters when populated", async ({
      page,
    }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validHomeAddress,
        "Address line 2 (optional)": "A",
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedHomeAddressErrors.addressLine2MinMax,
      );

      const errorMessageElement = addressForm.locator(
        "#home-address-line-2-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedHomeAddressErrors.addressLine2MinMax,
      );
    });

    test("if address line 2 exceeds max character length", async ({ page }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validHomeAddress,
        "Address line 2 (optional)": "a".repeat(101),
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedHomeAddressErrors.addressLine2MinMax,
      );

      const errorMessageElement = addressForm.locator(
        "#home-address-line-2-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedHomeAddressErrors.addressLine2MinMax,
      );
    });

    test("if address line 2 contains invalid characters", async ({ page }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validHomeAddress,
        "Address line 2 (optional)": "Flat 1@",
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedHomeAddressErrors.addressLine2InvalidCharacters,
      );

      const errorMessageElement = addressForm.locator(
        "#home-address-line-2-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedHomeAddressErrors.addressLine2InvalidCharacters,
      );
    });

    test("if town or city is missing", async ({ page }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        "Address line 1": "4 Privet Drive",
        Postcode: "SW1A 1AA",
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        CLIENT_DETAILS_ERROR.MISSING_HOME_TOWN_OR_CITY,
      );

      const errorMessageElement = addressForm.locator(
        "#home-town-or-city-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        CLIENT_DETAILS_ERROR.MISSING_HOME_TOWN_OR_CITY,
      );
    });

    test("if town or city is less than 2 characters", async ({ page }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validHomeAddress,
        "Town or city": "A",
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedHomeAddressErrors.townOrCityMinMax,
      );

      const errorMessageElement = addressForm.locator(
        "#home-town-or-city-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedHomeAddressErrors.townOrCityMinMax,
      );
    });

    test("if town or city exceeds max character length", async ({ page }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validHomeAddress,
        "Town or city": "a".repeat(101),
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedHomeAddressErrors.townOrCityMinMax,
      );

      const errorMessageElement = addressForm.locator(
        "#home-town-or-city-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedHomeAddressErrors.townOrCityMinMax,
      );
    });

    test("if town or city contains numbers", async ({ page }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validHomeAddress,
        "Town or city": "London2",
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedHomeAddressErrors.townOrCityInvalidCharacters,
      );

      const errorMessageElement = addressForm.locator(
        "#home-town-or-city-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedHomeAddressErrors.townOrCityInvalidCharacters,
      );
    });

    test("if town or city contains invalid characters", async ({ page }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validHomeAddress,
        "Town or city": "St. Albans",
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedHomeAddressErrors.townOrCityInvalidCharacters,
      );

      const errorMessageElement = addressForm.locator(
        "#home-town-or-city-error",
      );
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedHomeAddressErrors.townOrCityInvalidCharacters,
      );
    });

    test("if county is less than 3 characters when populated", async ({
      page,
    }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validHomeAddress,
        "County (optional)": "AB",
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedHomeAddressErrors.countyMinMax,
      );

      const errorMessageElement = addressForm.locator("#home-county-error");
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedHomeAddressErrors.countyMinMax,
      );
    });

    test("if county exceeds max character length", async ({ page }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validHomeAddress,
        "County (optional)": "a".repeat(51),
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedHomeAddressErrors.countyMinMax,
      );

      const errorMessageElement = addressForm.locator("#home-county-error");
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedHomeAddressErrors.countyMinMax,
      );
    });

    test("if county contains numbers", async ({ page }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validHomeAddress,
        "County (optional)": "Surrey2",
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedHomeAddressErrors.countyInvalidCharacters,
      );

      const errorMessageElement = addressForm.locator("#home-county-error");
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedHomeAddressErrors.countyInvalidCharacters,
      );
    });

    test("if county contains invalid characters", async ({ page }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validHomeAddress,
        "County (optional)": "St. Mary",
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedHomeAddressErrors.countyInvalidCharacters,
      );

      const errorMessageElement = addressForm.locator("#home-county-error");
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedHomeAddressErrors.countyInvalidCharacters,
      );
    });

    test("if postcode is missing", async ({ page }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        "Address line 1": "4 Privet Drive",
        "Town or city": "London",
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        CLIENT_DETAILS_ERROR.MISSING_HOME_POSTCODE,
      );

      const errorMessageElement = addressForm.locator("#home-postcode-error");
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        CLIENT_DETAILS_ERROR.MISSING_HOME_POSTCODE,
      );
    });

    test("if postcode is less than 5 characters", async ({ page }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validHomeAddress,
        Postcode: "A1 1",
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedHomeAddressErrors.postcodeInvalid,
      );

      const errorMessageElement = addressForm.locator("#home-postcode-error");
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedHomeAddressErrors.postcodeInvalid,
      );
    });

    test("if postcode exceeds max character length", async ({ page }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validHomeAddress,
        Postcode: "AA11 1AAA",
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedHomeAddressErrors.postcodeInvalid,
      );

      const errorMessageElement = addressForm.locator("#home-postcode-error");
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedHomeAddressErrors.postcodeInvalid,
      );
    });

    test("if postcode contains punctuation", async ({ page }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        ...validHomeAddress,
        Postcode: "SW1A-1AA",
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        expectedHomeAddressErrors.postcodeInvalid,
      );

      const errorMessageElement = addressForm.locator("#home-postcode-error");
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        expectedHomeAddressErrors.postcodeInvalid,
      );
    });

    test("if postcode has invalid UK postcode format", async ({ page }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = page.getByTestId("home-address-form");

      await getAndUpdateFormFields(page, {
        ...validHomeAddress,
        Postcode: "ABCDE",
      });

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();

      await expect(page.getByRole("alert")).toContainText(
        expectedHomeAddressErrors.postcodeInvalid,
      );
      await expect(addressForm.locator("#home-postcode-error")).toContainText(
        expectedHomeAddressErrors.postcodeInvalid,
      );
    });
  });

  test.describe("conflicting no fixed abode and home address", () => {
    test("shows a single conflict error when no fixed abode is checked and address line 1 is entered", async ({
      page,
      checkAccessibility,
    }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");
      await expect(errorSummary).not.toBeVisible();

      await getAndUpdateFormFields(page, {
        "Address line 1": "4 Privet Drive",
      });
      await page.getByLabel("My client has no fixed abode").check();

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(page.url()).toContain("/apply/client-details/home-address");
      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      await expect(errorSummary).toContainText(
        CLIENT_DETAILS_ERROR.CONFLICTING_NO_FIXED_ABODE_AND_HOME_ADDRESS,
      );

      const checkboxErrorMessageElement = addressForm.locator(
        "#has-no-fixed-abode-error",
      );
      await expect(checkboxErrorMessageElement).toBeVisible();
      await expect(checkboxErrorMessageElement).toContainText(
        CLIENT_DETAILS_ERROR.CONFLICTING_NO_FIXED_ABODE_AND_HOME_ADDRESS,
      );

      const conflictLink = errorSummary.getByRole("link");
      await expect(conflictLink).toHaveCount(1);
      await expect(conflictLink).toHaveText(
        CLIENT_DETAILS_ERROR.CONFLICTING_NO_FIXED_ABODE_AND_HOME_ADDRESS,
      );
      await expect(conflictLink).toHaveAttribute("href", "#has-no-fixed-abode");
      await expect(addressForm.locator(".govuk-error-message")).toHaveCount(1);
      await expect(
        page.getByLabel("My client has no fixed abode"),
      ).toBeChecked();
      await expect(addressForm.getByLabel("Address line 1")).toHaveValue(
        "4 Privet Drive",
      );

      await checkAccessibility();
    });

    test("shows a single conflict error when no fixed abode is checked and an optional field is entered", async ({
      page,
    }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");

      await getAndUpdateFormFields(page, {
        "County (optional)": "Surrey",
      });
      await page.getByLabel("My client has no fixed abode").check();

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(page.url()).toContain("/apply/client-details/home-address");
      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        CLIENT_DETAILS_ERROR.CONFLICTING_NO_FIXED_ABODE_AND_HOME_ADDRESS,
      );

      await expect(errorSummary.getByRole("link")).toHaveCount(1);
      await expect(errorSummary.getByRole("link")).toHaveAttribute(
        "href",
        "#has-no-fixed-abode",
      );
      await expect(addressForm.locator(".govuk-error-message")).toHaveCount(1);
      await expect(
        addressForm.locator("#has-no-fixed-abode-error"),
      ).toContainText(
        CLIENT_DETAILS_ERROR.CONFLICTING_NO_FIXED_ABODE_AND_HOME_ADDRESS,
      );
      await expect(addressForm.getByLabel("County (optional)")).toHaveValue(
        "Surrey",
      );
      await expect(
        addressForm.locator("#home-address-line-1-error"),
      ).toHaveCount(0);
    });

    test("shows a single conflict error when town or city and postcode are entered and no fixed abode is checked", async ({
      page,
    }) => {
      await page.goto("/apply/client-details/home-address");
      const addressForm = await page.getByTestId("home-address-form");
      const errorSummary = await page.getByRole("alert");

      await getAndUpdateFormFields(page, {
        "Town or city": "London",
        Postcode: "SW1A 1AA",
      });
      await page.getByLabel("My client has no fixed abode").check();

      await addressForm
        .getByRole("button", { name: copy("common.continue") })
        .click();
      await page.waitForLoadState("domcontentloaded");

      await expect(page.url()).toContain("/apply/client-details/home-address");
      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        CLIENT_DETAILS_ERROR.CONFLICTING_NO_FIXED_ABODE_AND_HOME_ADDRESS,
      );

      await expect(errorSummary.getByRole("link")).toHaveCount(1);
      await expect(errorSummary.getByRole("link")).toHaveAttribute(
        "href",
        "#has-no-fixed-abode",
      );
      await expect(addressForm.locator(".govuk-error-message")).toHaveCount(1);
      await expect(
        addressForm.locator("#has-no-fixed-abode-error"),
      ).toContainText(
        CLIENT_DETAILS_ERROR.CONFLICTING_NO_FIXED_ABODE_AND_HOME_ADDRESS,
      );
      await expect(addressForm.getByLabel("Town or city")).toHaveValue(
        "London",
      );
      await expect(addressForm.getByLabel("Postcode")).toHaveValue("SW1A 1AA");

      await expect(
        addressForm.locator("#home-address-line-1-error"),
      ).toHaveCount(0);
      await expect(addressForm.locator("#home-county-error")).toHaveCount(0);
    });
  });
});
