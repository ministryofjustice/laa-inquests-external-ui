import { test, expect } from "../../../fixtures/index.js";
import type { Locator } from "playwright-core";
import {
  DECEASED_RELATIONSHIP_MAX_CHARACTER_LENGTH,
  DECEASED_RELATIONSHIP_MIN_CHARACTER_LENGTH,
} from "#src/infrastructure/locales/constants.js";
import {
  copy,
  copyGroup,
  escapeRegExp,
  pageTitle,
} from "#tests/playwright/utils/copy.js";
import {
  validateHeader,
  validateBackButton,
  validateCSRFToken,
  validateContinueButton,
  validateFormAttributes,
  continueToNextPage,
} from "../../../utils/govuk-validators.js";

const DECEASED_DETAILS_ERROR = copyGroup("forms.deceasedDetails.errors");
const RELATIONSHIP = "pages.apply.deceasedDetails.clientRelationship";
const FAMILY_MEMBER = "pages.apply.deceasedDetails.familyMember";
const NOT_ELIGIBLE = "pages.apply.deceasedDetails.notEligible";
const ECF_GUIDANCE_URL =
  "https://www.gov.uk/guidance/legal-aid-apply-for-exceptional-case-funding";

test.describe("Provider can", () => {
  let form: Locator;
  test.beforeEach(async ({ page }) => {
    await page.goto("/apply/deceased-details/client-relationship");
    form = await page.getByTestId("deceased-client-relationship-form");
  });

  test("view deceased client relationship page", async ({
    page,
    checkAccessibility,
  }) => {
    await validateHeader(page, copy(`${RELATIONSHIP}.heading`), 1);
    await validateBackButton(page, "/apply/deceased-details/dob");
    await validateFormAttributes(
      form,
      "/apply/deceased-details/client-relationship",
    );
    await validateCSRFToken(form);
    await validateContinueButton(form);
    await expect(page).toHaveTitle(pageTitle(copy(`${RELATIONSHIP}.heading`)));

    await expect(
      page.getByText(copy(`${FAMILY_MEMBER}.requirement`)),
    ).toBeVisible();
    await expect(
      page.getByText(copy(`${FAMILY_MEMBER}.definitionIntro`)),
    ).toBeVisible();
    await expect(
      page.getByText(copy(`${FAMILY_MEMBER}.relative`)),
    ).toBeVisible();
    await expect(
      page.getByText(copy(`${FAMILY_MEMBER}.parentalResponsibility`)),
    ).toBeVisible();
    await expect(
      page.getByText(copy(`${FAMILY_MEMBER}.cohabitant`)),
    ).toBeVisible();

    const yesRadioLabel = form.getByLabel(copy(`${RELATIONSHIP}.yesLabel`));
    const noRadioLabel = form.getByLabel(copy(`${RELATIONSHIP}.noLabel`));
    const relationshipInput = form.getByLabel(
      copy(`${RELATIONSHIP}.relationshipLabel`),
    );
    await expect(yesRadioLabel).toBeVisible();
    await expect(noRadioLabel).toBeVisible();
    await expect(relationshipInput).toBeHidden();
    await yesRadioLabel.click();
    await expect(relationshipInput).toBeVisible();
    await expect(
      form.getByText(copy(`${RELATIONSHIP}.relationshipHint`)),
    ).toBeVisible();

    await checkAccessibility();
  });

  test("continue to coroners reference when they've filled in client relationship", async ({
    page,
  }) => {
    await fillClientRelationshipInput(form);
    await continueToNextPage(form, page);
    await expect(page.url()).toContain(
      "apply/deceased-details/coroner-reference",
    );
  });

  test("includes the revealed field in the yes radio's accessible name", async ({
    checkAccessibility,
  }) => {
    const yesRadio = form.locator(
      'input[name="deceased-has-client-relationship"][value="true"]',
    );

    await expect(yesRadio).toHaveAccessibleName(
      new RegExp(
        `^${escapeRegExp(copy(`${RELATIONSHIP}.yesLabel`))}\\s+\\.\\s+${escapeRegExp(copy(`${RELATIONSHIP}.yesRevealHint`))}$`,
      ),
    );

    await yesRadio.check();
    await expect(
      form.getByRole("textbox", {
        name: copy(`${RELATIONSHIP}.relationshipLabel`),
        exact: true,
      }),
    ).toBeVisible();

    await checkAccessibility();
  });

  test("shows an error when no radio option is selected", async ({ page }) => {
    await continueToNextPage(form, page);

    await expect(page.url()).toContain(
      "/apply/deceased-details/client-relationship",
    );
    await expect(
      form.getByText(DECEASED_DETAILS_ERROR.RELATIONSHIP_SELECTION_REQUIRED),
    ).toBeVisible();
  });

  test("renders the ineligible page when no is selected", async ({
    page,
    checkAccessibility,
  }) => {
    const noRadioLabel = form.getByLabel(copy(`${RELATIONSHIP}.noLabel`));
    await noRadioLabel.click();

    await continueToNextPage(form, page);

    await expect(page).toHaveURL("/apply/deceased-details/client-relationship");
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${NOT_ELIGIBLE}.heading`),
      }),
    ).toBeVisible();
    await expect(page).toHaveTitle(pageTitle(copy(`${NOT_ELIGIBLE}.heading`)));
    await expect(
      page.getByText(copy(`${FAMILY_MEMBER}.requirement`)),
    ).toBeVisible();
    await expect(
      page.getByText(copy(`${FAMILY_MEMBER}.definitionIntro`)),
    ).toBeVisible();
    await expect(page.locator(".govuk-list--bullet li")).toHaveText([
      copy(`${FAMILY_MEMBER}.relative`),
      copy(`${FAMILY_MEMBER}.parentalResponsibility`),
      copy(`${FAMILY_MEMBER}.cohabitant`),
    ]);
    await expect(page.getByTestId("ecf-guidance")).toHaveText(
      copy(`${FAMILY_MEMBER}.notFamilyMember`, {
        link: copy(`${FAMILY_MEMBER}.ecfLinkText`),
      }),
    );
    await expect(
      page.getByRole("link", { name: copy(`${FAMILY_MEMBER}.ecfLinkText`) }),
    ).toHaveAttribute("href", ECF_GUIDANCE_URL);
    await expect(
      page.getByRole("button", {
        name: copy(`${NOT_ELIGIBLE}.newApplicationButton`),
      }),
    ).toHaveAttribute("href", "/apply/new-application");

    await checkAccessibility();
  });

  test("back link returns from the ineligible page to the relationship form", async ({
    page,
  }) => {
    await form.getByLabel(copy(`${RELATIONSHIP}.noLabel`)).click();
    await continueToNextPage(form, page);

    const backLink = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });
    await expect(backLink).toHaveAttribute(
      "href",
      "/apply/deceased-details/client-relationship",
    );
    await backLink.click();

    await expect(page).toHaveURL("/apply/deceased-details/client-relationship");
    await expect(form).toBeVisible();
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${RELATIONSHIP}.heading`),
      }),
    ).toBeVisible();
  });

  test("starting a new application from the ineligible page clears the application data", async ({
    page,
    authorizeStep,
  }) => {
    await form.getByLabel(copy(`${RELATIONSHIP}.noLabel`)).click();
    await continueToNextPage(form, page);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: copy(`${NOT_ELIGIBLE}.heading`),
      }),
    ).toBeVisible();

    await page
      .getByRole("button", {
        name: copy(`${NOT_ELIGIBLE}.newApplicationButton`),
      })
      .click();
    await expect(page).toHaveURL("/apply");

    // Journey progress is cleared, so later steps are no longer reachable
    await page.goto("/apply/deceased-details/client-relationship");
    await expect(page).toHaveURL("/apply");

    // With access restored, the previous answer must no longer be populated
    await authorizeStep("/apply/deceased-details/client-relationship");
    await page.goto("/apply/deceased-details/client-relationship");
    await expect(
      page
        .getByTestId("deceased-client-relationship-form")
        .getByLabel(copy(`${RELATIONSHIP}.noLabel`)),
    ).not.toBeChecked();
  });

  test("shows an error when yes is selected but relationship is empty", async ({
    page,
  }) => {
    const yesRadioLabel = form.getByLabel(copy(`${RELATIONSHIP}.yesLabel`));
    await yesRadioLabel.click();

    await continueToNextPage(form, page);

    await expect(page.url()).toContain(
      "/apply/deceased-details/client-relationship",
    );
    await expect(
      form.getByText(copy("forms.deceasedDetails.errors.MISSING_RELATIONSHIP")),
    ).toBeVisible();
  });

  test("shows an error when relationship exceeds 70 characters", async ({
    page,
  }) => {
    const yesRadioLabel = form.getByLabel(copy("common.yes"));
    await yesRadioLabel.click();

    const relationshipInput = form.getByLabel(
      copy(`${RELATIONSHIP}.relationshipLabel`),
    );
    await relationshipInput.fill("a".repeat(71));

    await continueToNextPage(form, page);

    await expect(page.url()).toContain(
      "/apply/deceased-details/client-relationship",
    );
    await expect(
      form.getByText(
        copy(
          "forms.deceasedDetails.errors.RELATIONSHIP_EXCEEDS_MAX_CHARACTER_LENGTH",
          {
            min: DECEASED_RELATIONSHIP_MIN_CHARACTER_LENGTH,
            max: DECEASED_RELATIONSHIP_MAX_CHARACTER_LENGTH,
          },
        ),
      ),
    ).toBeVisible();
  });

  test("fill in details, continue and navigate back with deceased details client relationship automatically filled in", async ({
    page,
  }) => {
    await fillClientRelationshipInput(form);
    await continueToNextPage(form, page);

    await page.goto("/apply/deceased-details/client-relationship");
    const yesRadioLabel = form.getByLabel(copy(`${RELATIONSHIP}.yesLabel`));
    await expect(yesRadioLabel).toBeChecked();
    const yesInputLabel = form.getByLabel(
      copy(`${RELATIONSHIP}.relationshipLabel`),
    );
    await expect(yesInputLabel).toHaveValue("Father");
  });

  async function fillClientRelationshipInput(form: Locator) {
    const yesRadioLabel = form.getByLabel(copy(`${RELATIONSHIP}.yesLabel`));
    await yesRadioLabel.click();

    const yesInputLabel = form.getByLabel(
      copy(`${RELATIONSHIP}.relationshipLabel`),
    );
    await yesInputLabel.fill("Father");
  }
});
