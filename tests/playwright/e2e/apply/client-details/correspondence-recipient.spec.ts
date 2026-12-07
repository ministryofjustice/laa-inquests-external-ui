import { test, expect } from "../../../fixtures/index.js";
import { MAX_CHARACTER_LENGTH } from "#src/infrastructure/locales/constants.js";
import {
  copy,
  copyGroup,
  escapeRegExp,
  pageTitle,
} from "#tests/playwright/utils/copy.js";

const CLIENT_DETAILS_ERROR = copyGroup("forms.clientDetails.errors");
const RECIPIENT = "pages.apply.clientDetails.correspondenceRecipient";

test.describe("Client details - correspondence recipient", () => {
  test("renders recipient form with expected title, options and hint", async ({
    page,
    checkAccessibility,
  }) => {
    await page.goto("/apply/client-details/correspondence-recipient");

    const backButton = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });
    const heading = page.getByRole("heading", {
      level: 1,
      name: copy(`${RECIPIENT}.heading`),
    });

    const form = page.getByTestId("correspondence-recipient-form");
    const personOption = form.getByLabel(copy(`${RECIPIENT}.personLabel`));
    const organisationOption = form.getByLabel(
      copy(`${RECIPIENT}.organisationLabel`),
    );
    const noOption = form.getByLabel(copy("common.no"));
    const noHint = form.getByText(copy(`${RECIPIENT}.noHint`));

    await expect(page).toHaveTitle(pageTitle(copy(`${RECIPIENT}.heading`)));
    await expect(backButton).toBeVisible();
    await expect(heading).toBeVisible();
    await expect(form).toBeVisible();
    await expect(personOption).toBeVisible();
    await expect(organisationOption).toBeVisible();
    await expect(noOption).toBeVisible();
    await expect(noHint).toBeVisible();

    await checkAccessibility();
  });

  test("shows validation error when no option is selected", async ({
    page,
  }) => {
    await page.goto("/apply/client-details/correspondence-recipient");
    const errorSummary = await page.getByRole("alert");
    await expect(errorSummary).not.toBeVisible();

    const form = page.getByTestId("correspondence-recipient-form");
    await form.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForLoadState("domcontentloaded");

    await expect(errorSummary).toBeVisible();
    await expect(errorSummary).toContainText(copy("common.errorSummaryTitle"));
    await expect(errorSummary).toContainText(
      CLIENT_DETAILS_ERROR.CORRESPONDENCE_RECIPIENT_NOT_SELECTED,
    );

    await expect(form.locator("#correspondence-recipient-error")).toBeVisible();
  });

  test("includes the revealed fields in the yes radios' accessible names", async ({
    page,
    checkAccessibility,
  }) => {
    await page.goto("/apply/client-details/correspondence-recipient");

    const form = page.getByTestId("correspondence-recipient-form");
    const person = form.locator(
      'input[name="correspondence-recipient"][value="PERSON"]',
    );
    const organisation = form.locator(
      'input[name="correspondence-recipient"][value="ORGANISATION"]',
    );

    await expect(person).toHaveAccessibleName(
      new RegExp(
        `^${escapeRegExp(copy(`${RECIPIENT}.personLabel`))}\\s+\\.\\s+${escapeRegExp(copy(`${RECIPIENT}.personRevealHint`))}$`,
      ),
    );
    await expect(organisation).toHaveAccessibleName(
      new RegExp(
        `^${escapeRegExp(copy(`${RECIPIENT}.organisationLabel`))}\\s+\\.\\s+${escapeRegExp(copy(`${RECIPIENT}.organisationRevealHint`))}$`,
      ),
    );

    await person.check();
    await expect(
      form.getByRole("textbox", {
        name: copy(`${RECIPIENT}.personNameLabel`),
        exact: true,
      }),
    ).toBeVisible();
    await checkAccessibility();

    await organisation.check();
    await expect(
      form.getByRole("textbox", {
        name: copy(`${RECIPIENT}.organisationNameLabel`),
        exact: true,
      }),
    ).toBeVisible();
    await checkAccessibility();
  });

  test("shows validation error when person is selected and name is empty", async ({
    page,
  }) => {
    await page.goto("/apply/client-details/correspondence-recipient");
    const errorSummary = await page.getByRole("alert");
    await expect(errorSummary).not.toBeVisible();

    await page.getByLabel("Yes, a person").check();
    await page.getByRole("button", { name: copy("common.continue") }).click();

    await page.waitForLoadState("domcontentloaded");

    await expect(errorSummary).toBeVisible();
    await expect(errorSummary).toContainText(copy("common.errorSummaryTitle"));
    await expect(errorSummary).toContainText(
      CLIENT_DETAILS_ERROR.MISSING_CORRESPONDENCE_RECIPIENT_PERSON_NAME,
    );

    const form = page.getByTestId("correspondence-recipient-form");
    await expect(
      form.locator("#correspondence-recipient-person-name-error"),
    ).toBeVisible();
  });

  test("shows validation error when person name exceeds 100 characters", async ({
    page,
  }) => {
    const personNameTooLongMessage = copy(
      "forms.clientDetails.errors.CORRESPONDENCE_RECIPIENT_PERSON_NAME_EXCEEDS_MAX_CHARACTER_LENGTH",
      { max: MAX_CHARACTER_LENGTH },
    );
    await page.goto("/apply/client-details/correspondence-recipient");
    const errorSummary = await page.getByRole("alert");
    await expect(errorSummary).not.toBeVisible();

    const form = page.getByTestId("correspondence-recipient-form");
    await page.getByLabel("Yes, a person").check();
    await page
      .locator("#correspondence-recipient-person-name")
      .fill("a".repeat(101));
    await form.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForLoadState("domcontentloaded");

    await expect(errorSummary).toBeVisible();
    await expect(errorSummary).toContainText(copy("common.errorSummaryTitle"));
    await expect(errorSummary).toContainText(personNameTooLongMessage);

    const errorMessageElement = form.locator(
      "#correspondence-recipient-person-name-error",
    );
    await expect(errorMessageElement).toBeVisible();
    await expect(errorMessageElement).toContainText(personNameTooLongMessage);
    await expect(page.url()).toContain(
      "/apply/client-details/correspondence-recipient",
    );
  });

  test("shows validation error when person name contains invalid characters", async ({
    page,
  }) => {
    await page.goto("/apply/client-details/correspondence-recipient");
    const errorSummary = await page.getByRole("alert");
    await expect(errorSummary).not.toBeVisible();

    const form = page.getByTestId("correspondence-recipient-form");
    await page.getByLabel("Yes, a person").check();
    await page.locator("#correspondence-recipient-person-name").fill("John@");
    await form.getByRole("button", { name: copy("common.continue") }).click();

    await page.waitForLoadState("domcontentloaded");

    await expect(errorSummary).toBeVisible();
    await expect(errorSummary).toContainText(copy("common.errorSummaryTitle"));
    await expect(errorSummary).toContainText(
      CLIENT_DETAILS_ERROR.CORRESPONDENCE_RECIPIENT_PERSON_NAME_INVALID_CHARACTERS,
    );

    const errorMessageElement = form.locator(
      "#correspondence-recipient-person-name-error",
    );
    await expect(errorMessageElement).toBeVisible();
    await expect(errorMessageElement).toContainText(
      CLIENT_DETAILS_ERROR.CORRESPONDENCE_RECIPIENT_PERSON_NAME_INVALID_CHARACTERS,
    );
    await expect(page.url()).toContain(
      "/apply/client-details/correspondence-recipient",
    );
  });

  test("continues when person name contains unicode characters", async ({
    page,
  }) => {
    await page.goto("/apply/client-details/correspondence-recipient");

    await page.getByLabel("Yes, a person").check();
    await page
      .locator("#correspondence-recipient-person-name")
      .fill("Jos\u00E9 \u0141ukasz");
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForLoadState("domcontentloaded");

    await expect(page.url()).toContain("/apply/proceeding");
  });

  test("continues to proceedings page when no is selected", async ({
    page,
  }) => {
    await page.goto("/apply/client-details/correspondence-recipient");

    await page.getByLabel("No").check();
    await page.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForLoadState("domcontentloaded");

    await expect(page.url()).toContain("/apply/proceeding");
  });

  test("clears no organisation specified error when switching from organisation to person option", async ({
    page,
  }) => {
    await page.goto("/apply/client-details/correspondence-recipient");
    const errorSummary = await page.getByRole("alert");

    const form = page.getByTestId("correspondence-recipient-form");

    await page.getByLabel("Yes, an organisation").check();
    await form.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForLoadState("domcontentloaded");

    await expect(
      form.locator("#correspondence-recipient-organisation-name-error"),
    ).toBeVisible();

    await page.getByLabel("Yes, a person").check();

    await expect(
      form.locator("#correspondence-recipient-organisation-name-error"),
    ).not.toBeVisible();

    const personNameInput = page.locator(
      "#correspondence-recipient-person-name",
    );
    await expect(personNameInput).toBeVisible();
    await expect(
      form.locator("#correspondence-recipient-person-name-error"),
    ).not.toBeVisible();
  });
  test("clears no person specified error when switching from person to organisation option", async ({
    page,
  }) => {
    await page.goto("/apply/client-details/correspondence-recipient");

    const form = page.getByTestId("correspondence-recipient-form");

    await page.getByLabel("Yes, a person").check();
    await form.getByRole("button", { name: copy("common.continue") }).click();
    await page.waitForLoadState("domcontentloaded");

    await expect(
      form.locator("#correspondence-recipient-person-name-error"),
    ).toBeVisible();

    await page.getByLabel("Yes, an organisation").check();

    await expect(
      form.locator("#correspondence-recipient-person-name-error"),
    ).not.toBeVisible();

    const orgNameInput = page.locator(
      "#correspondence-recipient-organisation-name",
    );
    await expect(orgNameInput).toBeVisible();
    await expect(
      form.locator("#correspondence-recipient-organisation-name-error"),
    ).not.toBeVisible();
  });
});
