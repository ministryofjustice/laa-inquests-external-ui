import type { Page } from "@playwright/test";
import { expect, type AuthorizeStep } from "../fixtures/index.js";
import { getAndUpdateFormFields } from "../fixtures/pages/Apply.js";
import { copy } from "./copy.js";
import { continueToNextPage } from "./govuk-validators.js";
import {
  coronersLetterUpload,
  type CoronersLetterFile,
} from "./uploads/index.js";

export async function goToUploadCoronersLetter(
  page: Page,
  authorizeStep: AuthorizeStep,
): Promise<void> {
  await page.goto("/apply/office-accounts");
  await page.getByRole("radio").first().check();
  await page.getByRole("button", { name: copy("common.continue") }).click();
  await page.waitForURL("**/apply/client-details/name-and-dob");
  await authorizeStep("/apply/upload-coroners-letter");
  await page.goto("/apply/upload-coroners-letter");
}

interface DateParts {
  Day: string;
  Month: string;
  Year: string;
}

export interface ApplicationDates {
  clientDateOfBirth: DateParts;
  deceasedDateOfDeath: DateParts;
  deceasedDateOfBirth: DateParts;
}

const DEFAULT_APPLICATION_DATES: ApplicationDates = {
  clientDateOfBirth: { Day: "01", Month: "01", Year: "1990" },
  deceasedDateOfDeath: { Day: "01", Month: "01", Year: "2025" },
  deceasedDateOfBirth: { Day: "01", Month: "01", Year: "2000" },
};

export async function completeApplicationUpToClientDeclaration(
  page: Page,
  coronersLetter?: CoronersLetterFile,
  dates: Partial<ApplicationDates> = {},
): Promise<void> {
  const { clientDateOfBirth, deceasedDateOfDeath, deceasedDateOfBirth } = {
    ...DEFAULT_APPLICATION_DATES,
    ...dates,
  };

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
      ...clientDateOfBirth,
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

  await getAndUpdateFormFields(page, { ...deceasedDateOfDeath });
  await continueNextPage("deceased-date-of-death-form");
  await expect(page.url()).toContain("/apply/deceased-details/dob");

  await getAndUpdateFormFields(page, { ...deceasedDateOfBirth });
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

  await coronersLetterUpload(page).upload(coronersLetter);
  await continueNextPage("upload-coroners-letter-form");
  await expect(page.url()).toContain("/apply/check-your-answers");

  await page.getByRole("button", { name: "Continue" }).click();
  await page.waitForLoadState("domcontentloaded");
  await expect(page.url()).toContain("/apply/confirmation/client-declaration");
}

export async function submitClientDeclaration(page: Page): Promise<void> {
  const form = page.getByTestId("client-declaration-form");
  await form
    .getByRole("checkbox", {
      name: copy("pages.apply.declaration.confirmLabel"),
    })
    .check();
  await form
    .getByRole("button", {
      name: copy("pages.apply.clientDeclaration.submitButton"),
    })
    .click();
}
