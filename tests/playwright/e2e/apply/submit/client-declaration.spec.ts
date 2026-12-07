import type { Page } from "@playwright/test";
import { test, expect } from "#tests/playwright/fixtures/index.js";
import { copy, pageTitle } from "#tests/playwright/utils/copy.js";
import { getAndUpdateFormFields } from "#tests/playwright/fixtures/pages/Apply.js";
import {
  continueToNextPage,
  validateBackButton,
  validateCSRFToken,
  validateFormAttributes,
  validateHeader,
} from "../../../utils/govuk-validators.js";
import { coronersLetterUpload } from "../../../utils/coroners-letter-upload.js";
// Copy owned by a use case; moving it to en.json is deferred to the use-case codes ticket
import { CLIENT_DECLARATION_ERROR } from "#src/infrastructure/locales/constants.js";

const previousPage = "/apply/check-your-answers";
const currentPage = "/apply/confirmation/client-declaration";
const nextPage = "/apply/confirmation/success";

const CLIENT_DECLARATION = "pages.apply.clientDeclaration";
const CONFIRM_LABEL = "pages.apply.declaration.confirmLabel";
const headerText = (): string => copy(`${CLIENT_DECLARATION}.heading`);
const PROVIDER_NAME = "Test Firm";
const proceedingLabel = (proceedingId: string): string =>
  copy("pages.apply.proceedings.optionLabel", {
    id: proceedingId,
    name: copy(`pages.apply.proceedings.options.${proceedingId}.name`),
  });

async function completeApplicationUpToClientDeclaration(
  page: Page,
): Promise<void> {
  const continueNextPage = async (formTestId: string): Promise<void> => {
    const form = await page.getByTestId(formTestId);
    await continueToNextPage(form, page);
  };

  await page.goto("/apply/office-accounts");
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForURL("**/apply/client-details/name-and-dob");

  await getAndUpdateFormFields(
    page,
    {
      "First name": "test",
      "Last name": "surname",
      Day: "01",
      Month: "01",
      Year: "1990",
      Yes: "",
      "What was your client's last name at birth?": "Last name at birth",
    },
    ["Last name"],
  );
  await continueNextPage("client-details-form");
  await expect(page.url()).toContain("/apply/client-details/nino");

  await getAndUpdateFormFields(page, {
    Yes: "",
    "Enter your client's National Insurance number": "PC123456C",
  });
  await continueNextPage("nino-form");
  await expect(page.url()).toContain(
    "/apply/client-details/has-prev-application",
  );

  const previousApplicationForm = page.getByTestId("has-prev-application-form");
  await previousApplicationForm
    .getByRole("radio", { name: "No", exact: true })
    .check();
  await continueNextPage("has-prev-application-form");

  await expect(page.url()).toContain("/apply/client-details/home-address");
  await getAndUpdateFormFields(page, {
    "Address line 1": "1 Street",
    "Town or city": "My town",
    Postcode: "SW122AA",
  });
  await continueNextPage("home-address-form");

  await expect(page.url()).toContain(
    "/apply/client-details/correspondence-address-source",
  );
  await getAndUpdateFormFields(page, { "My client's UK home address": "" });
  await continueNextPage("correspondence-address-source-form");

  await expect(page.url()).toContain(
    "/apply/client-details/correspondence-recipient",
  );
  await getAndUpdateFormFields(page, { No: "" });
  await continueNextPage("correspondence-recipient-form");

  await expect(page.url()).toContain("/apply/proceeding");
  await page
    .getByLabel(
      "IQ017 - An individual has died in detention under the Mental Health Act 1983",
      { exact: true },
    )
    .click();
  await continueNextPage("add-proceeding-form");

  await expect(page.url()).toContain("/apply/deceased-details/name");

  await getAndUpdateFormFields(
    page,
    {
      "First name": "bob",
      "Last name": "boberton",
    },
    ["Last name"],
  );
  await continueNextPage("deceased-details-form");
  await expect(page.url()).toContain("/apply/deceased-details/dod");

  await getAndUpdateFormFields(page, {
    Day: "01",
    Month: "01",
    Year: "2025",
  });
  await continueNextPage("deceased-date-of-death-form");
  await expect(page.url()).toContain("/apply/deceased-details/dob");

  await getAndUpdateFormFields(page, {
    Day: "01",
    Month: "01",
    Year: "2000",
  });
  await continueNextPage("deceased-date-of-birth-form");
  await expect(page.url()).toContain(
    "/apply/deceased-details/client-relationship",
  );

  await getAndUpdateFormFields(page, {
    "Yes, my client is a family member": "",
    "My client is the deceased's:": "guardian",
  });
  await continueNextPage("deceased-client-relationship-form");
  await expect(page.url()).toContain(
    "/apply/deceased-details/coroner-reference",
  );

  await getAndUpdateFormFields(page, {
    "Do you have a reference number from the coroner? (optional)": "123356789",
  });
  await continueNextPage("deceased-coroner-reference-form");
  await expect(page.url()).toContain(
    "/apply/deceased-details/further-information",
  );

  await getAndUpdateFormFields(page, {
    Yes: "",
    "Enter details of any linked or bridged inquests you are aware of (optional)":
      "further details here",
  });
  await continueNextPage("deceased-further-information-form");
  await expect(page.url()).toContain("/apply/public-authority");

  await page.getByLabel("Department for Transport", { exact: true }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForLoadState("domcontentloaded");
  await expect(page.url()).toContain("/apply/upload-coroners-letter");

  await coronersLetterUpload(page).upload();
  await continueNextPage("upload-coroners-letter-form");
  await expect(page.url()).toContain("/apply/check-your-answers");

  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForLoadState("domcontentloaded");
  await expect(page.url()).toContain(currentPage);
}

test.describe("Provider can", () => {
  test("view the client declaration page", async ({
    page,
    checkAccessibility,
    authorizeStep,
  }) => {
    await page.goto("/apply/client-details/name-and-dob");
    const nameForm = page.getByTestId("client-details-form");

    const [firstName, surname] = ["Test", "User"];
    await getAndUpdateFormFields(
      page,
      {
        "First name": firstName,
        "Last name": surname,
        Day: "1",
        Month: "1",
        Year: "2000",
        No: "",
      },
      ["Last name"],
    );
    await continueToNextPage(nameForm, page);

    await authorizeStep(currentPage);
    await page.goto(currentPage);
    const form = await page.getByTestId("client-declaration-form");

    await validateHeader(page, headerText(), 1);
    await validateBackButton(page, previousPage);
    await validateFormAttributes(form, currentPage);
    await validateCSRFToken(form);

    await expect(page).toHaveTitle(pageTitle(headerText()));

    await expect(
      form.getByText(copy(`${CLIENT_DECLARATION}.clientConfirms`)),
    ).toBeVisible();

    const lists = await form.getByRole("list").all();
    await expect(lists[0].getByRole("listitem")).toHaveText([
      copy(`${CLIENT_DECLARATION}.clientInstructed`, {
        firstName,
        lastName: surname,
        providerName: PROVIDER_NAME,
      }),
      copy(`${CLIENT_DECLARATION}.clientPrivacyPolicy`, {
        link: copy(`${CLIENT_DECLARATION}.clientPrivacyPolicyLinkText`),
      }),
      copy(`${CLIENT_DECLARATION}.clientComplete`),
    ]);

    const warnings = await form.locator(".govuk-warning-text").all();
    await expect(warnings).toHaveLength(2);
    await expect(warnings[0]).toContainText(
      copy(`${CLIENT_DECLARATION}.penaltyIntro`),
    );
    await expect(lists[1].getByRole("listitem")).toHaveText([
      copy(`${CLIENT_DECLARATION}.penaltyProsecuted`),
      copy(`${CLIENT_DECLARATION}.penaltyFinancial`),
      copy(`${CLIENT_DECLARATION}.penaltyLegalAidStopped`),
    ]);
    await expect(
      form.getByText(copy(`${CLIENT_DECLARATION}.emailCopy`)),
    ).toBeVisible();
    await expect(
      form.getByText(
        copy(`${CLIENT_DECLARATION}.providerConfirms`, {
          providerName: PROVIDER_NAME,
        }),
      ),
    ).toBeVisible();
    await expect(lists[2].getByRole("listitem")).toHaveText([
      copy(`${CLIENT_DECLARATION}.providerComplete`),
      copy(`${CLIENT_DECLARATION}.providerAuthorised`, {
        providerName: PROVIDER_NAME,
      }),
      copy(`${CLIENT_DECLARATION}.providerSignedCopy`),
    ]);
    await expect(warnings[1]).toContainText(
      copy(`${CLIENT_DECLARATION}.falseDeclarationIntro`),
    );
    await expect(lists[3].getByRole("listitem")).toHaveText([
      copy(`${CLIENT_DECLARATION}.falseDeclarationProsecution`),
      copy(`${CLIENT_DECLARATION}.falseDeclarationNullification`),
      copy(`${CLIENT_DECLARATION}.falseDeclarationSanctions`),
    ]);

    const checkBox = await form.getByRole("checkbox", {
      name: copy(CONFIRM_LABEL),
    });
    await expect(checkBox).toBeVisible();
    await expect(
      form.getByRole("button", {
        name: copy(`${CLIENT_DECLARATION}.submitButton`),
      }),
    ).toBeVisible();
    await expect(
      form.getByRole("button", {
        name: copy(`${CLIENT_DECLARATION}.submitButton`),
      }),
    ).toHaveAttribute("data-prevent-double-click", "true");
    await checkAccessibility();
  });

  test("submitting the declaration redirects to confirmation success", async ({
    page,
  }) => {
    await completeApplicationUpToClientDeclaration(page);

    const form = await page.getByTestId("client-declaration-form");
    await form.getByRole("checkbox", { name: copy(CONFIRM_LABEL) }).check();
    await form
      .getByRole("button", { name: copy(`${CLIENT_DECLARATION}.submitButton`) })
      .click();
    await page.waitForLoadState("domcontentloaded");
    await expect(page.url()).toContain(nextPage);
  });

  test("submitting the declaration twice at the same time shows confirmation success", async ({
    page,
  }) => {
    await completeApplicationUpToClientDeclaration(page);
    const form = page.getByTestId("client-declaration-form");
    const csrfToken = await form.locator('input[name="_csrf"]').inputValue();

    const inProgressSubmission = page.request.post(currentPage, {
      form: { _csrf: csrfToken, "client-declaration-confirmation": "true" },
      maxRedirects: 0,
    });
    await form
      .getByRole("checkbox", {
        name: "I confirm that I have read and agree to the declaration",
      })
      .check();
    await form.getByRole("button", { name: "Submit" }).click();

    await page.waitForURL(`**${nextPage}`);
    await expect(page.locator(".govuk-panel")).toContainText("INQ-YYY-123");
    expect((await inProgressSubmission).status()).toBe(302);
  });

  test("sees validation error when declaration is not confirmed", async ({
    page,
    checkAccessibility,
  }) => {
    await page.goto(currentPage);
    const form = await page.getByTestId("client-declaration-form");
    await form
      .getByRole("button", { name: copy(`${CLIENT_DECLARATION}.submitButton`) })
      .click();
    await page.waitForLoadState("domcontentloaded");
    await expect(page.url()).toContain(currentPage);
    const errorSummary = page.locator(".govuk-error-summary");
    await expect(errorSummary).toBeVisible();
    await expect(errorSummary).toContainText(copy("common.errorSummaryTitle"));
    await expect(errorSummary).toContainText(
      CLIENT_DECLARATION_ERROR.NO_CONFIRMATION,
    );
    await checkAccessibility();
  });
});
