import { Page, type Locator } from "@playwright/test";
import { test, expect } from "../../../fixtures/index.js";
import { MAX_CHARACTER_LENGTH } from "#src/infrastructure/locales/constants.js";
import { getAndUpdateFormFields } from "#tests/playwright/fixtures/pages/Apply.js";
import {
  copy,
  copyGroup,
  escapeRegExp,
  pageTitle,
} from "#tests/playwright/utils/copy.js";

const CLIENT_DETAILS_ERROR = copyGroup("forms.clientDetails.errors");
const NAME_AND_DOB = "pages.apply.clientDetails.nameAndDob";

test.describe("Client details - name and dob", () => {
  test("renders basic details header and back link", async ({
    page,
    checkAccessibility,
  }) => {
    await page.goto("/apply/client-details/name-and-dob");
    const clientDetailsHeading = await page.getByRole("heading", {
      level: 1,
      name: copy(`${NAME_AND_DOB}.heading`),
    });
    const backButton = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });

    await expect(clientDetailsHeading).toBeVisible();

    await expect(backButton).toBeVisible();
    await expect(backButton).toHaveAttribute("href", "/apply/office-accounts");

    await checkAccessibility();
  });

  test("sets the browser tab title from the page heading", async ({ page }) => {
    await page.goto("/apply/client-details/name-and-dob");

    await expect(page).toHaveTitle(pageTitle(copy(`${NAME_AND_DOB}.heading`)));
  });

  test("renders basic client details form", async ({ page }) => {
    await page.goto("/apply/client-details/name-and-dob");

    const basicDetailsForm = await page.getByTestId("client-details-form");
    const errorSummary = await page.getByRole("alert");
    const firstNameLabel = basicDetailsForm.getByLabel(
      copy(`${NAME_AND_DOB}.firstNameLabel`),
    );
    const lastNameLabel = basicDetailsForm.getByLabel(
      copy(`${NAME_AND_DOB}.lastNameLabel`),
      {
        exact: true,
      },
    );
    const nameChangedLabel = basicDetailsForm.getByText(
      copy(`${NAME_AND_DOB}.nameChangedLegend`),
    );
    const yesNameChangedLabel = basicDetailsForm.getByLabel(copy("common.yes"));
    const yesNameChangedInputLabel = basicDetailsForm.getByLabel(
      copy(`${NAME_AND_DOB}.lastNameAtBirthLabel`),
    );
    const noNameChangedLabel = basicDetailsForm.getByLabel(copy("common.no"));

    const dobLabel = basicDetailsForm.getByText(
      copy(`${NAME_AND_DOB}.dobLegend`),
    );
    const continueButton = basicDetailsForm.getByRole("button");

    await expect(basicDetailsForm).toBeVisible();
    await expect(firstNameLabel).toBeVisible();
    await expect(lastNameLabel).toBeVisible();
    await expect(nameChangedLabel).toBeVisible();
    await expect(yesNameChangedLabel).toBeVisible();
    await expect(noNameChangedLabel).toBeVisible();
    await expect(yesNameChangedInputLabel).toBeHidden();
    await yesNameChangedLabel.click();
    await expect(yesNameChangedInputLabel).toBeVisible();
    await expect(errorSummary).not.toBeVisible();

    await expect(dobLabel).toBeVisible();
    await expect(continueButton).toHaveText(copy("common.continue"));
    await expect(continueButton).toHaveAttribute("type", "submit");

    await getAndUpdateFormFields(
      page,
      {
        "First name": "Testuser",
        "Last name": "Surname",
        Day: "1",
        Month: "1",
        Year: "2000",
        No: "",
      },
      ["Last name"],
    );

    await continueButton.click();
    await page.waitForLoadState("domcontentloaded");
    await expect(errorSummary).not.toBeVisible();
    await expect(page.url()).toContain("apply/client-details/nino");
  });

  test("strips spaces from date of birth parts", async ({
    page,
    checkAccessibility,
  }) => {
    await page.goto("/apply/client-details/name-and-dob");

    await getAndUpdateFormFields(
      page,
      {
        "First name": "Testuser",
        "Last name": "Surname",
        Day: "1 ",
        Month: " 1",
        Year: "2000",
        No: "",
      },
      ["Last name"],
    );

    await page
      .getByTestId("client-details-form")
      .getByRole("button", { name: copy("common.continue") })
      .click();
    await expect(page).toHaveURL(/\/apply\/client-details\/nino$/v);

    await page.goto("/apply/client-details/name-and-dob");
    await expect(page.locator("#dob-day")).toHaveValue("1");
    await expect(page.locator("#dob-month")).toHaveValue("1");

    await checkAccessibility();
  });

  test("includes the revealed field in the yes radio's accessible name", async ({
    page,
    checkAccessibility,
  }) => {
    await page.goto("/apply/client-details/name-and-dob");

    const form = page.getByTestId("client-details-form");
    const yesRadio = form.locator('input[name="name-change"][value="true"]');

    await expect(yesRadio).toHaveAccessibleName(
      new RegExp(
        `^${escapeRegExp(copy("common.yes"))}\\s+\\.\\s+${escapeRegExp(copy(`${NAME_AND_DOB}.yesRevealHint`))}$`,
      ),
    );

    await yesRadio.check();
    await expect(
      form.getByLabel(copy(`${NAME_AND_DOB}.lastNameAtBirthLabel`)),
    ).toBeVisible();

    await checkAccessibility();
  });

  test.describe("render validation errors", () => {
    test("if first name input is missing", async ({ page }) => {
      await page.goto("/apply/client-details/name-and-dob");
      const basicDetailsForm = await page.getByTestId("client-details-form");
      const continueButton = basicDetailsForm.getByRole("button");

      await continueButton.click();
      await page.waitForLoadState("domcontentloaded");

      const errorMessageElement = basicDetailsForm.locator("#first-name-error");
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        CLIENT_DETAILS_ERROR.MISSING_FIRST_NAME,
      );
    });

    test("if first name input is more than 100 characters", async ({
      page,
    }) => {
      await page.goto("/apply/client-details/name-and-dob");
      const basicDetailsForm = await page.getByTestId("client-details-form");
      const continueButton = basicDetailsForm.getByRole("button");
      await getAndUpdateFormFields(page, { "First name": "a".repeat(101) });

      const characterLengthHint = basicDetailsForm.locator("#first-name-hint");
      const characterLimitHintMessage = copy(
        `${NAME_AND_DOB}.characterLimitHint`,
        { max: MAX_CHARACTER_LENGTH },
      );
      await expect(characterLengthHint).toContainText(
        characterLimitHintMessage,
      );

      await continueButton.click();
      await page.waitForLoadState("domcontentloaded");

      const errorMessageElement = basicDetailsForm.locator("#first-name-error");

      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        copy(
          "forms.clientDetails.errors.FIRST_NAME_EXCEEDS_MAX_CHARACTER_LENGTH",
          {
            max: MAX_CHARACTER_LENGTH,
          },
        ),
      );
    });
    test("if last name input is missing", async ({ page }) => {
      await page.goto("/apply/client-details/name-and-dob");
      const basicDetailsForm = await page.getByTestId("client-details-form");
      const continueButton = basicDetailsForm.getByRole("button");
      await getAndUpdateFormFields(page, { "First name": "test name" });

      await continueButton.click();
      await page.waitForLoadState("domcontentloaded");

      const errorMessageElement = basicDetailsForm.locator("#last-name-error");

      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        CLIENT_DETAILS_ERROR.MISSING_LAST_NAME,
      );
    });

    test("if last name input is more than 100 characters", async ({ page }) => {
      await page.goto("/apply/client-details/name-and-dob");
      const basicDetailsForm = await page.getByTestId("client-details-form");
      const continueButton = basicDetailsForm.getByRole("button");

      await getAndUpdateFormFields(
        page,
        { "First name": "test name", "Last name": "a".repeat(101) },
        ["Last name"],
      );

      const characterLengthHint = basicDetailsForm.locator("#last-name-hint");
      const characterLimitHintMessage = copy(
        `${NAME_AND_DOB}.characterLimitHint`,
        { max: MAX_CHARACTER_LENGTH },
      );
      await expect(characterLengthHint).toContainText(
        characterLimitHintMessage,
      );

      await continueButton.click();
      await page.waitForLoadState("domcontentloaded");

      const errorMessageElement = basicDetailsForm.locator("#last-name-error");

      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        copy(
          "forms.clientDetails.errors.LAST_NAME_EXCEEDS_MAX_CHARACTER_LENGTH",
          {
            max: MAX_CHARACTER_LENGTH,
          },
        ),
      );
    });
    test("if no radio selected for last name changed input", async ({
      page,
    }) => {
      await page.goto("/apply/client-details/name-and-dob");
      const basicDetailsForm = await page.getByTestId("client-details-form");
      const continueButton = basicDetailsForm.getByRole("button");
      await getAndUpdateFormFields(
        page,
        { "First name": "testname", "Last name": "testington" },
        ["Last name"],
      );

      await continueButton.click();
      await page.waitForLoadState("domcontentloaded");

      const errorMessageElement =
        basicDetailsForm.locator("#name-change-error");

      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        CLIENT_DETAILS_ERROR.NAME_CHANGE_NOT_SELECTED,
      );
    });
    test("if radio is selected but birth name is not provided", async ({
      page,
    }) => {
      await page.goto("/apply/client-details/name-and-dob");
      const basicDetailsForm = await page.getByTestId("client-details-form");
      const continueButton = basicDetailsForm.getByRole("button");

      const { Yes: yesNameChangedRadio } = await getAndUpdateFormFields(
        page,
        { "First name": "testname", "Last name": "testington", Yes: "" },
        ["Last name"],
      );

      await continueButton.click();
      await page.waitForLoadState("domcontentloaded");

      await expect(yesNameChangedRadio).toBeChecked();
      const errorMessageElement = basicDetailsForm.locator(
        "#last-name-at-birth-error",
      );

      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        CLIENT_DETAILS_ERROR.MISSING_LAST_NAME_AT_BIRTH,
      );
    });
    test("renders partially filled in form entries from session on error", async ({
      page,
    }) => {
      await page.goto("/apply/client-details/name-and-dob");
      const basicDetailsForm = await page.getByTestId("client-details-form");
      const continueButton = await basicDetailsForm.getByRole("button");
      const { "First name": firstNameInput, "Last name": lastNameInput } =
        await getAndUpdateFormFields(
          page,
          { "First name": "testname", "Last name": "testington", Yes: "" },
          ["Last name"],
        );

      await continueButton.click();
      await page.waitForLoadState("domcontentloaded");

      await expect(firstNameInput).toHaveValue("testname");
      await expect(lastNameInput).toHaveValue("testington");
    });
    test("rejects a date of birth with an overlong day", async ({ page }) => {
      await page.goto("/apply/client-details/name-and-dob");

      const dayInput = page.locator("#dob-day");
      await expect(dayInput).toHaveAttribute("maxlength", "2");
      await dayInput.fill("001");
      await expect(dayInput).toHaveValue("00");

      await dayInput.evaluate((input) => input.removeAttribute("maxlength"));

      await getAndUpdateFormFields(
        page,
        {
          "First name": "Testuser",
          "Last name": "Test",
          Day: "001",
          Month: "1",
          Year: "2000",
          No: "",
        },
        ["Last name"],
      );

      await page
        .getByTestId("client-details-form")
        .getByRole("button", { name: "Continue" })
        .click();

      await expect(page).toHaveURL(/\/apply\/client-details\/name-and-dob$/);
      await expect(page.locator("#dob-error")).toContainText(
        CLIENT_DETAILS_ERROR.INVALID_DATE,
      );
    });
    test("rejects a date of birth with an overlong year", async ({ page }) => {
      await page.goto("/apply/client-details/name-and-dob");

      const yearInput = page.locator("#dob-year");
      await expect(yearInput).toHaveAttribute("maxlength", "4");
      await yearInput.fill("20000");
      await expect(yearInput).toHaveValue("2000");

      await yearInput.evaluate((input) => input.removeAttribute("maxlength"));

      await getAndUpdateFormFields(
        page,
        {
          "First name": "Testuser",
          "Last name": "Test",
          Day: "1",
          Month: "1",
          Year: "20000",
          No: "",
        },
        ["Last name"],
      );

      await page
        .getByTestId("client-details-form")
        .getByRole("button", { name: "Continue" })
        .click();

      await expect(page).toHaveURL(/\/apply\/client-details\/name-and-dob$/);
      await expect(page.locator("#dob-error")).toContainText(
        CLIENT_DETAILS_ERROR.INVALID_YEAR,
      );
    });
    test("shows dob error when not provided", async ({ page }) => {
      await page.goto("/apply/client-details/name-and-dob");
      const basicDetailsForm = await page.getByTestId("client-details-form");
      const continueButton = await basicDetailsForm.getByRole("button");

      await continueButton.click();
      await page.waitForLoadState("domcontentloaded");

      const errorMessageElement = basicDetailsForm.locator("#dob-error");
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        CLIENT_DETAILS_ERROR.MISSING_DOB_INPUT,
      );
    });
    test("shows dob error when non-numeric", async ({ page }) => {
      await page.goto("/apply/client-details/name-and-dob");
      const basicDetailsForm = await page.getByTestId("client-details-form");
      const continueButton = await basicDetailsForm.getByRole("button");

      await getAndUpdateFormFields(page, {
        Day: "test",
        Month: "test",
        Year: "test",
      });

      await continueButton.click();
      await page.waitForLoadState("domcontentloaded");

      const errorMessageElement = basicDetailsForm.locator("#dob-error");
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        CLIENT_DETAILS_ERROR.NON_NUMERIC_DATE,
      );
    });
    test("shows dob error when a date part is not a whole number", async ({
      page,
    }) => {
      await page.goto("/apply/client-details/name-and-dob");
      const basicDetailsForm = await page.getByTestId("client-details-form");
      const continueButton = await basicDetailsForm.getByRole("button");

      await page
        .locator("#dob-day")
        .evaluate((input) => input.removeAttribute("maxlength"));
      await page
        .locator("#dob-month")
        .evaluate((input) => input.removeAttribute("maxlength"));
      await page
        .locator("#dob-year")
        .evaluate((input) => input.removeAttribute("maxlength"));

      await getAndUpdateFormFields(page, {
        Day: "1.5",
        Month: "1",
        Year: "2000",
      });

      await continueButton.click();
      await page.waitForLoadState("domcontentloaded");

      const errorMessageElement = basicDetailsForm.locator("#dob-error");
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        CLIENT_DETAILS_ERROR.NOT_WHOLE_NUMBER_DATE,
      );
    });
    test("shows dob error when year is not 4 digits", async ({ page }) => {
      await page.goto("/apply/client-details/name-and-dob");
      const basicDetailsForm = await page.getByTestId("client-details-form");
      const continueButton = await basicDetailsForm.getByRole("button");

      await getAndUpdateFormFields(page, {
        Day: "1",
        Month: "1",
        Year: "100",
      });

      await continueButton.click();
      await page.waitForLoadState("domcontentloaded");

      const errorMessageElement = basicDetailsForm.locator("#dob-error");
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        CLIENT_DETAILS_ERROR.INVALID_YEAR,
      );
    });
    test("shows dob error when date is in the future", async ({ page }) => {
      await page.goto("/apply/client-details/name-and-dob");
      const basicDetailsForm = await page.getByTestId("client-details-form");
      const continueButton = await basicDetailsForm.getByRole("button");

      await getAndUpdateFormFields(page, {
        Day: "1",
        Month: "1",
        Year: "3000",
      });

      await continueButton.click();
      await page.waitForLoadState("domcontentloaded");

      const errorMessageElement = basicDetailsForm.locator("#dob-error");
      await expect(errorMessageElement).toBeVisible();
      await expect(errorMessageElement).toContainText(
        CLIENT_DETAILS_ERROR.FUTURE_DATE,
      );
    });
    test("renders error summary component summarising all errors", async ({
      page,
    }) => {
      await page.goto("/apply/client-details/name-and-dob");
      const basicDetailsForm = await page.getByTestId("client-details-form");
      const errorSummary = await page.getByRole("alert");
      const continueButton = await basicDetailsForm.getByRole("button");
      await continueButton.click();
      await page.waitForLoadState("domcontentloaded");

      await expect(errorSummary).toBeVisible();
      await expect(errorSummary).toContainText(
        copy("common.errorSummaryTitle"),
      );
      const firstNameError = errorSummary.getByText(
        CLIENT_DETAILS_ERROR.MISSING_FIRST_NAME,
      );

      const lastNameError = errorSummary.getByText(
        CLIENT_DETAILS_ERROR.MISSING_LAST_NAME,
      );
      const noRadioSelectedError = errorSummary.getByText(
        CLIENT_DETAILS_ERROR.NAME_CHANGE_NOT_SELECTED,
      );
      const noDobError = errorSummary.getByText(
        CLIENT_DETAILS_ERROR.MISSING_DOB_INPUT,
      );

      await expect(firstNameError).toBeVisible();
      await expect(lastNameError).toBeVisible();
      await expect(noRadioSelectedError).toBeVisible();
      await expect(noDobError).toBeVisible();
    });
  });
});
