import type { Locator, Page } from "@playwright/test";
import { test, expect } from "../../fixtures/index.js";
import { coronersLetterUpload } from "../../utils/coroners-letter-upload.js";
import { validateBackButton } from "../../utils/govuk-validators.js";
import {
  copy,
  copyGroup,
  escapeRegExp,
  pageTitle,
} from "#tests/playwright/utils/copy.js";

const VALIDATE_APPLICATION_ERROR = copyGroup(
  "forms.validateApplication.errors",
);

const CYA = "pages.apply.checkYourAnswers";
const FURTHER_INFORMATION = "pages.apply.deceasedDetails.furtherInformation";
const row = (key: string): string => copy(`${CYA}.rows.${key}`);
const card = (key: string): string => copy(`${CYA}.cards.${key}`);
// The summary list component joins "Change" and the hidden text into the link name
const changeLink = (key: string): string =>
  `${copy("common.change")} ${copy(`${CYA}.changeHidden.${key}`)}`;

test.describe("Apply - check your answers", () => {
  test("renders linked case details summary list when details are provided", async ({
    page,
    checkAccessibility,
    authorizeStep,
  }) => {
    await page.goto("/apply/deceased-details/further-information");

    await page.getByLabel(copy("common.yes")).click();
    await page
      .getByLabel(copy(`${FURTHER_INFORMATION}.detailsLabel`))
      .fill("Linked case details provided");
    await page.getByRole("button", { name: copy("common.continue") }).click();

    await authorizeStep("/apply/check-your-answers");

    await page.goto("/apply/check-your-answers");

    const linkedCaseDetailsSummary = page.getByTestId(
      "linked-case-details-summary-list",
    );
    await expect(linkedCaseDetailsSummary).toBeVisible();
    await expect(
      linkedCaseDetailsSummary.getByRole("heading", {
        level: 2,
        name: card("linkedCaseDetails"),
      }),
    ).toBeVisible();
    await expect(
      linkedCaseDetailsSummary.getByText(row("details"), { exact: true }),
    ).toBeVisible();
    await expect(
      linkedCaseDetailsSummary.getByText("Linked case details provided"),
    ).toBeVisible();
    await expect(linkedCaseDetailsSummary.getByRole("link")).toHaveAttribute(
      "href",
      "/apply/deceased-details/further-information?from=check-your-answers",
    );

    await checkAccessibility();
  });

  for (const payload of [
    "<img src=x onerror=alert(1)>",
    '"><script>alert(1)</script>',
    "x' onmouseover='alert(1)",
    '<a href="//evil.example\\path">click',
  ]) {
    test(`renders linked case details containing ${payload} as plain text`, async ({
      page,
      authorizeStep,
    }) => {
      await page.goto("/apply/deceased-details/further-information");

      await page.getByLabel(copy("common.yes")).click();
      await page
        .getByLabel(copy(`${FURTHER_INFORMATION}.detailsLabel`))
        .fill(payload);
      await page.getByRole("button", { name: copy("common.continue") }).click();

      await authorizeStep("/apply/check-your-answers");

      await page.goto("/apply/check-your-answers");

      const linkedCaseDetailsSummary = page.getByTestId(
        "linked-case-details-summary-list",
      );
      await expect(
        linkedCaseDetailsSummary.locator(".govuk-summary-list__value"),
      ).toHaveText(payload);
      await expect(
        linkedCaseDetailsSummary.locator(
          ".govuk-summary-list__value :is(img, script, a)",
        ),
      ).toHaveCount(0);
    });
  }

  test("does not render linked case details summary list when no is selected", async ({
    page,
    authorizeStep,
  }) => {
    await page.goto("/apply/deceased-details/further-information");

    await page
      .getByRole("radio", { name: copy("common.no"), exact: true })
      .click();
    await page.getByRole("button", { name: copy("common.continue") }).click();

    await authorizeStep("/apply/check-your-answers");

    await page.goto("/apply/check-your-answers");

    await expect(
      page.getByTestId("linked-case-details-summary-list"),
    ).toHaveCount(0);
  });

  test("renders check your answers page header and back link", async ({
    page,
  }) => {
    await page.goto("/apply/upload-coroners-letter");
    const coronersLetter = coronersLetterUpload(page);
    await coronersLetter.upload();
    await coronersLetter.clickContinue();
    await expect(page).toHaveURL("/apply/check-your-answers");

    const backButton = page.getByRole("link", {
      name: copy("common.back"),
      exact: true,
    });
    const checkYourAnswersHeading = await page.getByRole("heading", {
      level: 1,
      name: copy(`${CYA}.heading`),
    });

    await expect(checkYourAnswersHeading).toBeVisible();
    await expect(page).toHaveTitle(pageTitle(copy(`${CYA}.heading`)));

    await expect(backButton).toBeVisible();
    await expect(backButton).toHaveAttribute(
      "href",
      "/apply/upload-coroners-letter",
    );

    const pageInsetText = page.getByText(copy(`${CYA}.cannotChangeNotice`));
    await expect(pageInsetText).toBeVisible();

    const continueButton = page.getByRole("button", {
      name: copy("common.continue"),
      exact: true,
    });
    await expect(continueButton).toHaveText(copy("common.continue"));

    await continueButton.click();
    await page.waitForLoadState("domcontentloaded");
    await expect(page.url()).toContain(
      "/apply/confirmation/client-declaration",
    );
  });

  test("renders provider details summary list", async ({ page }) => {
    await page.goto("/apply/check-your-answers");

    const providerDetailsHeading = await page.getByRole("heading", {
      level: 2,
      name: copy(`${CYA}.sections.providerDetails`),
    });

    await expect(providerDetailsHeading).toBeVisible();

    const providerDetailsSummaryList = page.getByTestId(
      "provider-details-summary-list",
    );
    await expect(providerDetailsSummaryList).toBeVisible();

    const officeDetailsTableHeading =
      await providerDetailsSummaryList.getByRole("heading", {
        level: 2,
        name: card("officeDetails"),
      });
    await expect(officeDetailsTableHeading).toBeVisible();

    const officeDetailsChangeLink = providerDetailsSummaryList.getByRole(
      "link",
      {
        name: copy("common.change"),
      },
    );
    await expect(officeDetailsChangeLink).toBeVisible();

    await expect(officeDetailsChangeLink).toHaveAttribute(
      "href",
      "/apply/office-accounts?from=check-your-answers",
    );

    const officeAccountNumberRowTitle = providerDetailsSummaryList.getByText(
      row("officeAccountNumber"),
      {
        exact: true,
      },
    );
    await expect(officeAccountNumberRowTitle).toBeVisible();

    const officeAddressRowTitle = providerDetailsSummaryList.getByText(
      row("officeAddress"),
      {
        exact: true,
      },
    );
    await expect(officeAddressRowTitle).toBeVisible();
  });

  test("includes the firm name in the selected office address", async ({
    page,
  }) => {
    await page.goto("/apply/office-accounts?from=check-your-answers");

    await page
      .getByRole("radio", {
        name: "Test Firm, 1 Test Street, Suite 2, London, Greater London, SW1A 1AA",
      })
      .check();

    await page.getByRole("button", { name: copy("common.continue") }).click();
    await expect(page).toHaveURL("/apply/check-your-answers");

    await expect(
      page.getByTestId("provider-details-summary-list"),
    ).toContainText(
      "Test Firm, 1 Test Street, Suite 2, London, Greater London, SW1A 1AA",
    );
  });

  test("renders client details summary list", async ({ page }) => {
    await page.goto("/apply/check-your-answers");

    const caseDetailsHeading = await page.getByRole("heading", {
      level: 2,
      name: copy(`${CYA}.sections.caseDetails`),
    });

    await expect(caseDetailsHeading).toBeVisible();

    const clientDetailsSummaryList = page.getByTestId(
      "client-details-summary-list",
    );
    await expect(clientDetailsSummaryList).toBeVisible();

    const clientDetailsTableHeading = await clientDetailsSummaryList.getByRole(
      "heading",
      {
        level: 2,
        name: card("clientDetails"),
      },
    );
    await expect(clientDetailsTableHeading).toBeVisible();

    await expect(
      clientDetailsSummaryList.getByRole("link", {
        name: changeLink("firstName"),
      }),
    ).toHaveAttribute(
      "href",
      "/apply/client-details/name-and-dob?from=check-your-answers",
    );
    await expect(
      clientDetailsSummaryList.getByRole("link", {
        name: changeLink("lastName"),
      }),
    ).toHaveAttribute(
      "href",
      "/apply/client-details/name-and-dob?from=check-your-answers",
    );
    await expect(
      clientDetailsSummaryList.getByRole("link", {
        name: changeLink("dateOfBirth"),
      }),
    ).toHaveAttribute(
      "href",
      "/apply/client-details/name-and-dob?from=check-your-answers",
    );
    await expect(
      clientDetailsSummaryList.getByRole("link", {
        name: changeLink("homeAddress"),
      }),
    ).toHaveAttribute(
      "href",
      "/apply/client-details/home-address?from=check-your-answers",
    );
    await expect(
      clientDetailsSummaryList.getByRole("link", {
        name: changeLink("correspondenceAddress"),
      }),
    ).toHaveAttribute(
      "href",
      "/apply/client-details/correspondence-address-source?from=check-your-answers",
    );
    await expect(
      clientDetailsSummaryList.getByRole("link", {
        name: changeLink("careOfRecipient"),
      }),
    ).toHaveAttribute(
      "href",
      "/apply/client-details/correspondence-recipient?from=check-your-answers",
    );

    const firstNameRowTitle = clientDetailsSummaryList.getByText(
      row("firstName"),
      {
        exact: true,
      },
    );
    const lastNameRowTitle = clientDetailsSummaryList.getByText(
      row("lastName"),
      {
        exact: true,
      },
    );
    const dobRowTitle = clientDetailsSummaryList.getByText(row("dateOfBirth"), {
      exact: true,
    });
    const homeAddressRowTitle = clientDetailsSummaryList.getByText(
      row("homeAddress"),
      {
        exact: true,
      },
    );
    const correspondenceAddressRowTitle = clientDetailsSummaryList.getByText(
      row("correspondenceAddress"),
      {
        exact: true,
      },
    );

    await expect(firstNameRowTitle).toBeVisible();
    await expect(lastNameRowTitle).toBeVisible();
    await expect(dobRowTitle).toBeVisible();
    await expect(homeAddressRowTitle).toBeVisible();
    await expect(correspondenceAddressRowTitle).toBeVisible();
  });
  test("renders deceased details summary list", async ({ page }) => {
    await page.goto("/apply/check-your-answers");

    const inquestHeading = await page.getByRole("heading", {
      level: 2,
      name: copy(`${CYA}.sections.inquest`),
      exact: true,
    });

    await expect(inquestHeading).toBeVisible();

    const deceasedDetailsSummaryList = page.getByTestId(
      "deceased-details-summary-list",
    );
    await expect(deceasedDetailsSummaryList).toBeVisible();

    const deceasedDetailsTableHeading =
      await deceasedDetailsSummaryList.getByRole("heading", {
        level: 2,
        name: card("deceasedDetails"),
      });
    await expect(deceasedDetailsTableHeading).toBeVisible();

    await expect(
      deceasedDetailsSummaryList.getByRole("link", {
        name: changeLink("deceasedFirstName"),
      }),
    ).toHaveAttribute(
      "href",
      "/apply/deceased-details/name?from=check-your-answers",
    );
    await expect(
      deceasedDetailsSummaryList.getByRole("link", {
        name: changeLink("deceasedLastName"),
      }),
    ).toHaveAttribute(
      "href",
      "/apply/deceased-details/name?from=check-your-answers",
    );
    await expect(
      deceasedDetailsSummaryList.getByRole("link", {
        name: changeLink("deceasedDateOfBirth"),
      }),
    ).toHaveAttribute(
      "href",
      "/apply/deceased-details/dob?from=check-your-answers",
    );
    await expect(
      deceasedDetailsSummaryList.getByRole("link", {
        name: changeLink("deceasedDateOfDeath"),
      }),
    ).toHaveAttribute(
      "href",
      "/apply/deceased-details/dod?from=check-your-answers",
    );
    await expect(
      deceasedDetailsSummaryList.getByRole("link", {
        name: changeLink("clientRelationship"),
      }),
    ).toHaveAttribute(
      "href",
      "/apply/deceased-details/client-relationship?from=check-your-answers",
    );
    await expect(
      deceasedDetailsSummaryList.getByRole("link", {
        name: changeLink("coronerReference"),
      }),
    ).toHaveAttribute(
      "href",
      "/apply/deceased-details/coroner-reference?from=check-your-answers",
    );

    const firstNameRowTitle = deceasedDetailsSummaryList.getByText(
      row("firstName"),
      {
        exact: true,
      },
    );
    const lastNameRowTitle = deceasedDetailsSummaryList.getByText(
      row("lastName"),
      {
        exact: true,
      },
    );
    const dodTitle = deceasedDetailsSummaryList.getByText(row("dateOfDeath"), {
      exact: true,
    });
    const dobTitle = deceasedDetailsSummaryList.getByText(row("dateOfBirth"), {
      exact: true,
    });
    const clientRelationshipTitle = deceasedDetailsSummaryList.getByText(
      row("clientRelationship"),
      {
        exact: true,
      },
    );
    const inquestIdTitle = deceasedDetailsSummaryList.getByText(
      row("coronerReference"),
      {
        exact: true,
      },
    );

    await expect(firstNameRowTitle).toBeVisible();
    await expect(lastNameRowTitle).toBeVisible();
    await expect(dobTitle).toBeVisible();
    await expect(dodTitle).toBeVisible();
    await expect(clientRelationshipTitle).toBeVisible();
    await expect(inquestIdTitle).toBeVisible();
  });
  test("renders proceedings summary list", async ({ page }) => {
    await page.goto("/apply/check-your-answers");

    const proceedingsSummaryList = page.getByTestId("proceedings-summary-list");
    await expect(proceedingsSummaryList).toBeVisible();

    const proceedingsTableHeading = await proceedingsSummaryList.getByRole(
      "heading",
      {
        level: 2,
        name: card("proceedings"),
      },
    );
    await expect(proceedingsTableHeading).toBeVisible();

    await expect(proceedingsSummaryList.getByRole("link")).toHaveCount(0);
  });

  test("renders interested parties summary list", async ({ page }) => {
    await page.goto("/apply/check-your-answers");

    const interestedPartiesSummaryList = page.getByTestId(
      "interested-parties-summary-list",
    );
    await expect(interestedPartiesSummaryList).toBeVisible();

    const interestedPartiesTableHeading =
      await interestedPartiesSummaryList.getByRole("heading", {
        level: 2,
        name: card("interestedParties"),
      });
    await expect(interestedPartiesTableHeading).toBeVisible();

    await expect(interestedPartiesSummaryList.getByRole("link")).toHaveCount(0);
  });

  test("renders coroner's letter summary list", async ({ page }) => {
    await page.goto("/apply/check-your-answers");

    const coronersLetterSummaryList = page.getByTestId(
      "coroners-letter-summary-list",
    );
    await expect(coronersLetterSummaryList).toBeVisible();

    const coronersLetterTableHeading =
      await coronersLetterSummaryList.getByRole("heading", {
        level: 2,
        name: card("coronersLetter"),
      });
    await expect(coronersLetterTableHeading).toBeVisible();

    const coronersLetterChangeLink =
      coronersLetterSummaryList.getByRole("link");
    await expect(coronersLetterChangeLink).toBeVisible();

    await expect(coronersLetterChangeLink).toHaveAttribute(
      "href",
      "/apply/upload-coroners-letter?from=check-your-answers",
    );

    const fileNameRowTitle = coronersLetterSummaryList.getByText(
      row("fileName"),
    );

    await expect(fileNameRowTitle).toBeVisible();
  });

  test("displays an error summary when continuing without a coroner's letter", async ({
    page,
    checkAccessibility,
  }) => {
    await page.goto("/apply/check-your-answers");
    await page.getByRole("button", { name: "Continue", exact: true }).click();

    await expect(page).toHaveURL("/apply/check-your-answers");

    const errorSummary = page.locator(".govuk-error-summary");
    await expect(errorSummary).toBeVisible();
    await expect(errorSummary).toContainText("There is a problem");
    await expect(
      errorSummary.getByRole("link", {
        name: VALIDATE_APPLICATION_ERROR.NO_CORONERS_LETTER,
      }),
    ).toHaveAttribute("href", "#coroners-letter-change-link");

    await checkAccessibility();
  });

  test.describe("previous application", () => {
    const PREV_APPLICATION_URL = "/apply/client-details/has-prev-application";
    const PREV_APPLICATION_CHANGE_HREF = `${PREV_APPLICATION_URL}?from=check-your-answers`;
    const PAGE_COPY = "pages.apply.clientDetails.previousApplication";
    const ANSWER_KEY = row("previousApplication");
    const REFERENCE_KEY = row("previousLaaReference");
    const REFERENCE_LABEL = copy(`${PAGE_COPY}.referenceLabel`);
    const CHECK_YOUR_ANSWERS_URL = /\/apply\/check-your-answers$/;

    type Answer = "YES" | "NO" | "DONT_KNOW";
    const CYA_VALUE: Record<Answer, string> = {
      YES: copy("common.yes"),
      NO: copy("common.no"),
      DONT_KNOW: copy("common.dontKnow"),
    };

    const answerRadio = (page: Page, answer: Answer): Locator => {
      if (answer === "YES") {
        // The accessible name of Yes also includes the reveal hint
        return page.getByRole("radio", {
          name: new RegExp(`^${escapeRegExp(copy("common.yes"))}`),
        });
      }
      return page.getByRole("radio", {
        name:
          answer === "NO" ? copy("common.no") : copy(`${PAGE_COPY}.dontKnow`),
        exact: true,
      });
    };

    const selectAnswer = async (
      page: Page,
      answer: Answer,
      reference?: string,
    ): Promise<void> => {
      await answerRadio(page, answer).check();
      if (answer === "YES" && reference !== undefined) {
        await page.getByLabel(REFERENCE_LABEL).fill(reference);
      }
      await page.getByRole("button", { name: copy("common.continue") }).click();
    };

    const answerPreviousApplication = async (
      page: Page,
      answer: Answer,
      reference?: string,
    ): Promise<void> => {
      await page.goto(PREV_APPLICATION_URL);
      await selectAnswer(page, answer, reference);
    };

    const goToCheckYourAnswers = async (
      page: Page,
      authorizeStep: (pageUrl: string) => Promise<void>,
    ): Promise<Locator> => {
      await authorizeStep("/apply/check-your-answers");
      await page.goto("/apply/check-your-answers");
      return page.getByTestId("client-details-summary-list");
    };

    const summaryRow = (summaryList: Locator, key: string): Locator =>
      summaryList.locator(".govuk-summary-list__row").filter({
        has: summaryList.page().getByText(key, { exact: true }),
      });

    const rowValue = (summaryList: Locator, key: string): Locator =>
      summaryRow(summaryList, key).locator(".govuk-summary-list__value");

    const changeAnswerLink = (summaryList: Locator): Locator =>
      summaryList.getByRole("link", {
        name: changeLink("previousApplication"),
      });

    test("shows the answer, reference and Change links when yes is selected with a reference", async ({
      page,
      authorizeStep,
    }) => {
      await answerPreviousApplication(page, "YES", "INQ-ABC-DEF");

      const clientDetails = await goToCheckYourAnswers(page, authorizeStep);

      await expect(rowValue(clientDetails, ANSWER_KEY)).toHaveText(
        CYA_VALUE.YES,
      );
      await expect(rowValue(clientDetails, REFERENCE_KEY)).toHaveText(
        "INQ-ABC-DEF",
      );
      await expect(changeAnswerLink(clientDetails)).toHaveAttribute(
        "href",
        PREV_APPLICATION_CHANGE_HREF,
      );
      await expect(
        clientDetails.getByRole("link", {
          name: changeLink("previousLaaReference"),
        }),
      ).toHaveAttribute("href", PREV_APPLICATION_CHANGE_HREF);
    });

    test("shows the answer and Change link but no reference row when yes is selected without a reference", async ({
      page,
      authorizeStep,
    }) => {
      await answerPreviousApplication(page, "YES", "  ");

      const clientDetails = await goToCheckYourAnswers(page, authorizeStep);

      await expect(rowValue(clientDetails, ANSWER_KEY)).toHaveText(
        CYA_VALUE.YES,
      );
      await expect(summaryRow(clientDetails, REFERENCE_KEY)).toHaveCount(0);
      await expect(changeAnswerLink(clientDetails)).toHaveAttribute(
        "href",
        PREV_APPLICATION_CHANGE_HREF,
      );
    });

    for (const answer of ["NO", "DONT_KNOW"] as const) {
      test(`shows the answer and Change link but no reference row when ${answer} is selected`, async ({
        page,
        authorizeStep,
      }) => {
        await answerPreviousApplication(page, answer);

        const clientDetails = await goToCheckYourAnswers(page, authorizeStep);

        await expect(rowValue(clientDetails, ANSWER_KEY)).toHaveText(
          CYA_VALUE[answer],
        );
        await expect(summaryRow(clientDetails, REFERENCE_KEY)).toHaveCount(0);
        await expect(changeAnswerLink(clientDetails)).toHaveAttribute(
          "href",
          PREV_APPLICATION_CHANGE_HREF,
        );
      });

      test(`pre-selects only the ${answer} radio when changing the answer`, async ({
        page,
        authorizeStep,
      }) => {
        await answerPreviousApplication(page, answer);
        const clientDetails = await goToCheckYourAnswers(page, authorizeStep);

        await changeAnswerLink(clientDetails).click();

        const others = (["YES", "NO", "DONT_KNOW"] as const).filter(
          (value) => value !== answer,
        );
        await expect(answerRadio(page, answer)).toBeChecked();
        for (const other of others) {
          await expect(answerRadio(page, other)).not.toBeChecked();
        }
      });
    }

    test("returns to check your answers with the new answer and reference after changing no to yes", async ({
      page,
      authorizeStep,
    }) => {
      await answerPreviousApplication(page, "NO");
      const clientDetails = await goToCheckYourAnswers(page, authorizeStep);

      await changeAnswerLink(clientDetails).click();
      await expect(page).toHaveURL(new RegExp(`${PREV_APPLICATION_URL}\\?`));
      await validateBackButton(page, "/apply/check-your-answers");

      await selectAnswer(page, "YES", "INQ-NEW-001");

      await expect(page).toHaveURL(CHECK_YOUR_ANSWERS_URL);
      const updatedDetails = page.getByTestId("client-details-summary-list");
      await expect(rowValue(updatedDetails, ANSWER_KEY)).toHaveText(
        CYA_VALUE.YES,
      );
      await expect(rowValue(updatedDetails, REFERENCE_KEY)).toHaveText(
        "INQ-NEW-001",
      );
    });

    for (const answer of ["NO", "DONT_KNOW"] as const) {
      test(`returns to check your answers and clears the reference after changing yes to ${answer}`, async ({
        page,
        authorizeStep,
      }) => {
        await answerPreviousApplication(page, "YES", "INQ-OLD-001");
        const clientDetails = await goToCheckYourAnswers(page, authorizeStep);

        await changeAnswerLink(clientDetails).click();
        await selectAnswer(page, answer);

        await expect(page).toHaveURL(CHECK_YOUR_ANSWERS_URL);
        const updatedDetails = page.getByTestId("client-details-summary-list");
        await expect(rowValue(updatedDetails, ANSWER_KEY)).toHaveText(
          CYA_VALUE[answer],
        );
        await expect(summaryRow(updatedDetails, REFERENCE_KEY)).toHaveCount(0);

        await changeAnswerLink(updatedDetails).click();
        await answerRadio(page, "YES").check();
        await expect(page.getByLabel(REFERENCE_LABEL)).toHaveValue("");
      });
    }
  });
});
