import { strict as assert } from "assert";
import sinon from "sinon";
import { stubInterface, StubbedInstance } from "ts-sinon";
import type { Request, Response } from "express";
import { ConfirmationAdaptor } from "#src/adaptors/presenters/apply/Confirmation/Confirmation.adaptor.js";
import { Formatter } from "#src/utils/Formatter.js";
import type { ApplySubmitPort } from "#src/ports/source/inquests-api/SubmitApplication.port.js";
import type { SubmissionLockPort } from "#src/ports/source/SubmissionLock.port.js";
import { SubmitApplicationRequest } from "#src/adaptors/source/inquests-api/apply/SubmitApplication/models/SubmitApplication.types.js";
import type { SessionHelper } from "#src/adaptors/presenters/utils/SessionHelper.js";
import { SubmitApplicationUseCase } from "#src/use-cases/apply/confirmation/SubmitApplication.useCase.js";
import { copy, copyGroup } from "#tests/unit/helpers/copy.js";
import { v4 as uuidv4 } from "uuid";
import { APPLY_JOURNEY_SEQUENCE } from "#src/infrastructure/config/journeySequences.js";
import {
  SUBMISSION_WAIT_POLL_INTERVAL_MS,
  SUBMISSION_WAIT_TIMEOUT_MS,
} from "#src/infrastructure/locales/constants.js";

describe("Confirmation adaptor", () => {
  let confirmationFormatter: Formatter;
  let sessionHelper: StubbedInstance<SessionHelper>;
  let applySubmitPortStub: StubbedInstance<ApplySubmitPort>;
  let submissionLockStub: StubbedInstance<SubmissionLockPort>;

  let confirmationAdaptor: ConfirmationAdaptor;
  let responseStub: StubbedInstance<Response>;
  let requestStub: StubbedInstance<Request>;

  const testCoronersLetterId = uuidv4();
  const testCoronersLetterFileName = "test-coroners-letter.pdf";

  beforeEach(() => {
    responseStub = stubInterface<Response>();
    requestStub = stubInterface<Request>();
    applySubmitPortStub = stubInterface<ApplySubmitPort>();
    confirmationFormatter = new Formatter();
    sessionHelper = stubInterface<SessionHelper>();
    sessionHelper.clearFormData.resolves();
    submissionLockStub = stubInterface<SubmissionLockPort>();
    submissionLockStub.tryAcquire.resolves(true);
    submissionLockStub.release.resolves();
    confirmationAdaptor = new ConfirmationAdaptor(
      confirmationFormatter,
      new SubmitApplicationUseCase(applySubmitPortStub, submissionLockStub),
      sessionHelper,
    );
    responseStub.locals = {
      csrfToken: "abcdefg",
    };
  });

  it("render check your answers page", () => {
    confirmationAdaptor.renderCheckYourAnswers(requestStub, responseStub);
    assert.equal(responseStub.render.callCount, 1);
    const renderArgs = responseStub.render.getCall(0).args;
    assert.equal(renderArgs[0], "apply/check-your-answers");
  });

  it("render check your answers page strips whitespace from client date of birth parts", () => {
    requestStub.session.clientDobDay = "1 ";
    requestStub.session.clientDobMonth = " 12";
    requestStub.session.clientDobYear = " 1990 ";

    confirmationAdaptor.renderCheckYourAnswers(requestStub, responseStub);

    const viewModel = responseStub.render.getCall(0).args[1] as unknown as {
      client: { clientDob: string };
    };
    assert.equal(viewModel.client.clientDob, "1/12/1990");
  });

  describe("processCheckYourAnswersForm", () => {
    it("re-renders check your answers with an error and does not redirect when the coroner's letter is missing", () => {
      confirmationAdaptor.processCheckYourAnswersForm(
        requestStub,
        responseStub,
      );

      assert.equal(responseStub.redirect.callCount, 0);
      assert.equal(responseStub.render.callCount, 1);

      const renderArgs = responseStub.render.getCall(0).args;
      assert.equal(renderArgs[0], "apply/check-your-answers");

      const viewModel = renderArgs[1] as unknown as {
        csrfToken: string;
        errorSummaries: unknown;
      };
      assert.equal(viewModel.csrfToken, "abcdefg");
      assert.deepEqual(viewModel.errorSummaries, {
        coronersLetterError: {
          text: copyGroup("forms.validateApplication.errors")
            .NO_CORONERS_LETTER,
        },
      });
    });

    it("marks step complete and redirects to client declaration form", () => {
      requestStub.session.coronersLetterId = testCoronersLetterId;

      confirmationAdaptor.processCheckYourAnswersForm(
        requestStub,
        responseStub,
      );

      assert.equal(responseStub.redirect.callCount, 1);
      const redirectArgs = responseStub.redirect.getCall(0).args;
      assert.equal(redirectArgs[0], "/apply/confirmation/client-declaration");

      assert.equal(requestStub.session.lastCompletedStepIndex, 18);
    });
  });

  it("render check your answers page", () => {
    requestStub.session.selectedOfficeId = "0U651L";
    requestStub.session.selectedOfficeAddress =
      "123 Test Street, Test Town, TE1 1ST";
    requestStub.session.clientFirstName = "test name";
    requestStub.session.clientLastName = "last name";
    requestStub.session.clientLastNameAtBirth = "birth name";
    requestStub.session.clientNino = "AB123456C";
    requestStub.session.clientPreviousApplicationAnswer = "YES";
    requestStub.session.prevLaaReferenceInput = "L-123-456";
    requestStub.session.clientDobDay = "1";
    requestStub.session.clientDobMonth = "12";
    requestStub.session.clientDobYear = "1990";
    requestStub.session.clientHasNoFixedAbode = false;
    requestStub.session.clientHomeAddress = {
      addressLine1: "4 Privet Drive",
      addressLine2: "Little Whinging",
      townOrCity: "Little Whinging",
      county: "Surrey",
      postcode: "B1 123b",
    };
    requestStub.session.clientCorrespondenceAddressSource =
      "USE_CLIENT_HOME_ADDRESS";

    requestStub.session.deceasedFirstName = "deceased first name";
    requestStub.session.deceasedLastName = "deceased last name";

    requestStub.session.deceasedDateOfDeathDay = "6";
    requestStub.session.deceasedDateOfDeathMonth = "8";
    requestStub.session.deceasedDateOfDeathYear = "2001";
    requestStub.session.deceasedDateOfBirthDay = "7";
    requestStub.session.deceasedDateOfBirthMonth = "9";
    requestStub.session.deceasedDateOfBirthYear = "1978";
    requestStub.session.deceasedClientRelationship = "brother";
    requestStub.session.deceasedCoronerReference = "12345678910";
    requestStub.session.coronersLetterFileName = testCoronersLetterFileName;
    requestStub.session.deceasedFurtherInformation = "Case linked details";

    const publicAuthorities = [
      {
        publicAuthorityId: "12345",
        publicAuthorityDescription: "Test interested party",
      },
    ];

    const expectedFormattedPublicAuthorities = [
      {
        key: { text: "Test interested party" },
      },
    ];

    requestStub.session.selectedPublicAuthorities = publicAuthorities;

    requestStub.session.selectedProceeding = {
      proceedingId: "IQPC",
      proceedingName: "Death in police custody",
      matterType: "INQUEST",
    };

    confirmationAdaptor.renderCheckYourAnswers(requestStub, responseStub);
    assert.equal(responseStub.render.callCount, 1);
    const renderArgs = responseStub.render.getCall(0).args;
    assert.deepEqual(renderArgs[1], {
      csrfToken: "abcdefg",
      providerDetails: {
        officeId: "0U651L",
        officeAddress: "123 Test Street, Test Town, TE1 1ST",
      },
      client: {
        clientFirstName: "test name",
        clientLastName: "last name",
        clientLastNameAtBirth: "birth name",
        clientNino: "AB123456C",
        previousApplicationAnswer: copy("common.yes"),
        prevLaaReferenceInput: "L-123-456",
        clientDob: "1/12/1990",
        clientAddress:
          "4 Privet DriveLittle Whinging Little Whinging Surrey B1 123b",
        clientCorrespondenceAddress: copy(
          "pages.apply.checkYourAnswers.values.sameAsHomeAddress",
        ),
        clientCorrespondenceRecipient: copy(
          "pages.apply.clientDetails.correspondenceRecipient.noHint",
        ),
      },
      deceasedDetails: {
        deceasedFirstName: "deceased first name",
        deceasedLastName: "deceased last name",
        dateOfBirth: "7/9/1978",
        dateOfDeath: "6/8/2001",
        deceasedClientRelationship: "brother",
        deceasedCoronerReference: "12345678910",
        deceasedFurtherInformation: "Case linked details",
      },
      proceeding: {
        key: { text: "Death in police custody" },
      },
      publicAuthorities: expectedFormattedPublicAuthorities,
      coronersLetterFileName: testCoronersLetterFileName,
    });
  });

  for (const [sessionValue, labelKey] of [
    ["NO", "common.no"],
    ["DONT_KNOW", "common.dontKnow"],
  ]) {
    it(`shows ${sessionValue} as the previous application answer on check your answers`, () => {
      requestStub.session.clientPreviousApplicationAnswer = sessionValue;

      confirmationAdaptor.renderCheckYourAnswers(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0).args[1] as unknown as {
        client: { previousApplicationAnswer: string };
      };
      assert.equal(viewModel.client.previousApplicationAnswer, copy(labelKey));
    });
  }

  it("includes linked case details when deceased further information is yes", () => {
    requestStub.session.clientFirstName = "test name";
    requestStub.session.clientLastName = "last name";
    requestStub.session.clientDobDay = "1";
    requestStub.session.clientDobMonth = "12";
    requestStub.session.clientDobYear = "1990";
    requestStub.session.clientHasNoFixedAbode = true;
    requestStub.session.clientCorrespondenceAddressSource =
      "USE_CLIENT_HOME_ADDRESS";

    requestStub.session.deceasedFirstName = "deceased first name";
    requestStub.session.deceasedLastName = "deceased last name";
    requestStub.session.deceasedDateOfDeathDay = "6";
    requestStub.session.deceasedDateOfDeathMonth = "8";
    requestStub.session.deceasedDateOfDeathYear = "2001";
    requestStub.session.deceasedClientRelationship = "brother";
    requestStub.session.deceasedCoronerReference = "12345678910";
    requestStub.session.deceasedFurtherInformation = "Linked details text";
    requestStub.session.selectedPublicAuthorities = [];
    requestStub.session.selectedProceeding = {
      proceedingId: "IQPC",
      proceedingName: "Death in police custody",
      matterType: "INQUEST",
    };

    confirmationAdaptor.renderCheckYourAnswers(requestStub, responseStub);

    const renderArgs = responseStub.render.getCall(0).args;
    const renderModel = renderArgs[1] as unknown as {
      deceasedDetails: {
        deceasedFurtherInformation?: string;
        dateOfBirth?: string;
      };
    };

    assert.equal(
      renderModel.deceasedDetails.deceasedFurtherInformation,
      "Linked details text",
    );
    assert.equal(renderModel.deceasedDetails.dateOfBirth, "");
  });

  it("shows no fixed abode and the office address as the correspondence address when selected", () => {
    requestStub.session.clientFirstName = "test name";
    requestStub.session.clientLastName = "last name";
    requestStub.session.clientDobDay = "1";
    requestStub.session.clientDobMonth = "12";
    requestStub.session.clientDobYear = "1990";
    requestStub.session.clientHasNoFixedAbode = true;
    requestStub.session.clientCorrespondenceAddressSource =
      "USE_PROVIDER_ADDRESS";
    requestStub.session.selectedPublicAuthorities = [];

    confirmationAdaptor.renderCheckYourAnswers(requestStub, responseStub);

    const renderModel = responseStub.render.getCall(0).args[1] as unknown as {
      client: { clientAddress: string; clientCorrespondenceAddress: string };
    };

    assert.equal(
      renderModel.client.clientAddress.trim(),
      copy("pages.apply.checkYourAnswers.values.noFixedAbode"),
    );
    assert.equal(
      renderModel.client.clientCorrespondenceAddress,
      copy(
        "pages.apply.clientDetails.correspondenceAddressSource.providerAddressLabel",
      ),
    );
  });

  it("renders care of recipient as client when correspondence recipient is null", () => {
    requestStub.session.clientFirstName = "test name";
    requestStub.session.clientLastName = "last name";
    requestStub.session.clientDobDay = "1";
    requestStub.session.clientDobMonth = "12";
    requestStub.session.clientDobYear = "1990";
    requestStub.session.clientHasNoFixedAbode = false;
    requestStub.session.clientHomeAddress = {
      addressLine1: "4 Privet Drive",
      addressLine2: "Little Whinging",
      townOrCity: "Little Whinging",
      county: "Surrey",
      postcode: "B1 123b",
    };
    requestStub.session.clientCorrespondenceAddressSource =
      "USE_CLIENT_HOME_ADDRESS";
    requestStub.session.clientCorrespondenceRecipient = null;

    requestStub.session.deceasedFirstName = "deceased first name";
    requestStub.session.deceasedLastName = "deceased last name";
    requestStub.session.deceasedDateOfDeathDay = "6";
    requestStub.session.deceasedDateOfDeathMonth = "8";
    requestStub.session.deceasedDateOfDeathYear = "2001";
    requestStub.session.deceasedClientRelationship = "brother";
    requestStub.session.deceasedCoronerReference = "12345678910";
    requestStub.session.selectedPublicAuthorities = [];
    requestStub.session.selectedProceeding = {
      proceedingId: "IQPC",
      proceedingName: "Death in police custody",
      matterType: "INQUEST",
    };

    confirmationAdaptor.renderCheckYourAnswers(requestStub, responseStub);

    assert.equal(responseStub.render.callCount, 1);
    const renderArgs = responseStub.render.getCall(0).args;
    const renderModel = renderArgs[1] as unknown as {
      client: { clientCorrespondenceRecipient: string };
    };

    assert.equal(
      renderModel.client.clientCorrespondenceRecipient,
      copy("pages.apply.clientDetails.correspondenceRecipient.noHint"),
    );
  });

  it("renders check your answers page with proceedings table", () => {
    requestStub.session.clientFirstName = "test name";
    requestStub.session.clientLastName = "last name";
    requestStub.session.clientDobDay = "1";
    requestStub.session.clientDobMonth = "12";
    requestStub.session.clientDobYear = "1990";
    requestStub.session.clientHasNoFixedAbode = false;
    requestStub.session.clientHomeAddress = {
      addressLine1: "4 Privet Drive",
      addressLine2: "Little Whinging",
      townOrCity: "Little Whinging",
      county: "Surrey",
      postcode: "B1 123b",
    };
    requestStub.session.clientCorrespondenceAddressSource =
      "USE_CLIENT_HOME_ADDRESS";

    requestStub.session.deceasedFirstName = "deceased first name";
    requestStub.session.deceasedLastName = "deceased last name";
    requestStub.session.deceasedDateOfDeathDay = "6";
    requestStub.session.deceasedDateOfDeathMonth = "8";
    requestStub.session.deceasedDateOfDeathYear = "2001";
    requestStub.session.deceasedClientRelationship = "brother";
    requestStub.session.deceasedCoronerReference = "12345678910";

    const proceeding = {
      proceedingId: "IQPC",
      proceedingName: "Death in police custody",
      matterType: "INQUEST",
    };

    const expectedFormattedProceeding = {
      key: { text: "Death in police custody" },
    };

    requestStub.session.selectedProceeding = proceeding;
    requestStub.session.selectedPublicAuthorities = [];

    confirmationAdaptor.renderCheckYourAnswers(requestStub, responseStub);
    assert.equal(responseStub.render.callCount, 1);
    const renderArgs = responseStub.render.getCall(0).args;
    const renderModel = renderArgs[1] as unknown as Record<string, any>;

    assert.deepEqual(renderModel.proceeding, expectedFormattedProceeding);
  });

  it("render confirm success page", async () => {
    await confirmationAdaptor.renderConfirmSuccess(requestStub, responseStub);
    assert.equal(responseStub.render.callCount, 1);
    const renderArgs = responseStub.render.getCall(0).args;
    const renderModel = renderArgs[1] as unknown as Record<string, unknown>;
    assert.equal(renderArgs[0], "apply/confirm-success");
    assert.deepEqual(renderArgs[1], {
      csrfToken: "abcdefg",
      applicationReferenceNumber: "",
    });
    assert.equal(renderModel.backButtonUrl, undefined);
  });

  it("render confirm success page with application reference number", async () => {
    requestStub.session.applicationReferenceNumber = "L-ABC-123";

    await confirmationAdaptor.renderConfirmSuccess(requestStub, responseStub);
    assert.equal(responseStub.render.callCount, 1);
    const renderArgs = responseStub.render.getCall(0).args;
    assert.equal(renderArgs[0], "apply/confirm-success");
    assert.deepEqual(renderArgs[1], {
      csrfToken: "abcdefg",
      applicationReferenceNumber: "L-ABC-123",
    });
  });

  it("clears session data and deletes any leftover uploads after rendering confirm success page", async () => {
    requestStub.session.applicationReferenceNumber = "L-ABC-123";
    await confirmationAdaptor.renderConfirmSuccess(requestStub, responseStub);
    assert.ok(sessionHelper.clearFormData.calledOnceWithExactly(requestStub));
    assert.ok(responseStub.render.calledBefore(sessionHelper.clearFormData));
  });

  it("keeps the application reference number after rendering confirm success page", async () => {
    requestStub.session.applicationReferenceNumber = "L-ABC-123";
    sessionHelper.clearFormData.callsFake(async (req: Request) => {
      req.session.applicationReferenceNumber = undefined;
      await Promise.resolve();
    });

    await confirmationAdaptor.renderConfirmSuccess(requestStub, responseStub);

    assert.equal(requestStub.session.applicationReferenceNumber, "L-ABC-123");
  });

  describe("renderClientDeclarationForm", () => {
    it("initiates render of view", () => {
      confirmationAdaptor.renderClientDeclarationForm(
        requestStub,
        responseStub,
      );

      assert.equal(responseStub.render.callCount, 1);
      const renderArgs = responseStub.render.getCall(0).args;
      assert.equal(renderArgs[0], "apply/submit/client-declaration");
    });

    it("passes csrf token on render view initiation", () => {
      confirmationAdaptor.renderClientDeclarationForm(
        requestStub,
        responseStub,
      );

      const renderArgs = responseStub.render.getCall(0).args;
      const argsObject = renderArgs[1] as unknown as Record<string, unknown>;
      assert.equal(argsObject.csrfToken, "abcdefg");
    });

    it("passes session input data to render view initiation", () => {
      requestStub.session.clientFirstName = "Test";
      requestStub.session.clientLastName = "User";
      requestStub.session.firmName = "Test Firm";

      confirmationAdaptor.renderClientDeclarationForm(
        requestStub,
        responseStub,
      );

      const renderArgs = responseStub.render.getCall(0).args;
      const argsObject = renderArgs[1] as unknown as Record<string, any>;

      assert.equal(argsObject.clientDetails.firstName, "Test");
      assert.equal(argsObject.clientDetails.lastName, "User");
      assert.equal(argsObject.providerName, "Test Firm");
    });
  });

  describe("processClientDeclarationForm", () => {
    beforeEach(() => {
      requestStub.session.coronersLetterId = testCoronersLetterId;
      requestStub.session.coronersLetterFileName = testCoronersLetterFileName;
      requestStub.session.clientPreviousApplicationAnswer = "NO";
    });

    it("redirects to the success page without resubmitting when the application has already been submitted", async () => {
      requestStub.body["client-declaration-confirmation"] = "true";
      requestStub.session.applicationReferenceNumber = "L-ABC-123";

      await confirmationAdaptor.processClientDeclarationForm(
        requestStub,
        responseStub,
      );

      assert.equal(applySubmitPortStub.submitApplication.callCount, 0);
      assert.equal(sessionHelper.clearFormData.callCount, 0);
      assert.deepEqual(responseStub.redirect.getCall(0).args, [
        "/apply/confirmation/success",
      ]);
    });

    describe("when the application is already being submitted", () => {
      let clock: sinon.SinonFakeTimers;
      let reloadStub: sinon.SinonStub;

      beforeEach(() => {
        clock = sinon.useFakeTimers({ toFake: ["setTimeout", "Date"] });
        reloadStub = sinon.stub();
        requestStub.session.reload =
          reloadStub as unknown as typeof requestStub.session.reload;
        requestStub.body["client-declaration-confirmation"] = "true";
        submissionLockStub.tryAcquire.resolves(false);
      });

      afterEach(() => {
        clock.restore();
      });

      const processForm = async (waitMs: number): Promise<void> => {
        const processing = confirmationAdaptor.processClientDeclarationForm(
          requestStub,
          responseStub,
        );
        await clock.tickAsync(waitMs);
        await processing;
      };

      it("redirects to the success page once the first submission has saved its reference", async () => {
        reloadStub.onFirstCall().callsArg(0);
        reloadStub.onSecondCall().callsFake((callback: () => void) => {
          requestStub.session.applicationReferenceNumber = "L-ABC-123";
          callback();
        });

        await processForm(SUBMISSION_WAIT_POLL_INTERVAL_MS * 2);

        assert.equal(applySubmitPortStub.submitApplication.callCount, 0);
        assert.equal(sessionHelper.clearFormData.callCount, 0);
        assert.equal(reloadStub.callCount, 2);
        assert.deepEqual(responseStub.redirect.getCall(0).args, [
          "/apply/confirmation/success",
        ]);
      });

      it("redirects back to the declaration form if the first submission does not finish in time", async () => {
        reloadStub.callsArg(0);

        await processForm(
          SUBMISSION_WAIT_TIMEOUT_MS + SUBMISSION_WAIT_POLL_INTERVAL_MS,
        );

        assert.equal(applySubmitPortStub.submitApplication.callCount, 0);
        assert.deepEqual(responseStub.redirect.getCall(0).args, [
          "/apply/confirmation/client-declaration",
        ]);
      });

      it("throws when the session cannot be reloaded", async () => {
        const reloadError = new Error("session not found");
        reloadStub.callsArgWith(0, reloadError);

        await assert.rejects(
          processForm(SUBMISSION_WAIT_POLL_INTERVAL_MS),
          reloadError,
        );
        assert.equal(responseStub.redirect.callCount, 0);
      });

      it("uses the session and application ids as the lock key", async () => {
        (requestStub as { sessionID: string }).sessionID = "session-id";
        requestStub.session.applicationId = "application-id";
        reloadStub.callsFake((callback: () => void) => {
          requestStub.session.applicationReferenceNumber = "L-ABC-123";
          callback();
        });

        await processForm(SUBMISSION_WAIT_POLL_INTERVAL_MS);

        assert.deepEqual(submissionLockStub.tryAcquire.getCall(0).args, [
          "session-id:application-id",
        ]);
      });
    });

    it("re-renders declaration form with error when declaration checkbox is not selected", async () => {
      requestStub.session.clientFirstName = "Client";
      requestStub.session.clientLastName = "One";
      requestStub.session.firmName = "Test Firm";

      await confirmationAdaptor.processClientDeclarationForm(
        requestStub,
        responseStub,
      );

      assert.equal(applySubmitPortStub.submitApplication.callCount, 0);
      assert.equal(responseStub.redirect.callCount, 0);
      assert.equal(responseStub.render.callCount, 1);

      const renderArgs = responseStub.render.getCall(0).args;
      assert.equal(renderArgs[0], "apply/submit/client-declaration");

      assert.deepEqual(renderArgs[1], {
        csrfToken: "abcdefg",
        providerName: "Test Firm",
        clientDetails: {
          firstName: "Client",
          lastName: "One",
        },
        errorSummaries: {
          noDeclarationConfirmation: {
            text: "You need to confirm the declaration to submit this application",
          },
        },
      });
    });

    it("submits application, saves applicationReferenceNumber and redirects on 201", async () => {
      requestStub.body["client-declaration-confirmation"] = "true";
      requestStub.session.clientFirstName = "Client";
      requestStub.session.clientLastName = "One";
      requestStub.session.clientLastNameAtBirth = "Birthname";
      requestStub.session.clientDobDay = "05";
      requestStub.session.clientDobMonth = "10";
      requestStub.session.clientDobYear = "1989";
      requestStub.session.clientNino = "AB123456C";
      requestStub.session.clientPreviousApplicationAnswer = "YES";
      requestStub.session.prevLaaReferenceInput = "INQ-ABC-DEF";
      requestStub.session.selectedOfficeId = "001";
      requestStub.session.providerEmail = "test@example.com";
      requestStub.session.deceasedClientRelationship = "Spouse";

      requestStub.session.deceasedFirstName = "Deceased";
      requestStub.session.deceasedLastName = "Two";
      requestStub.session.deceasedDateOfBirthDay = "01";
      requestStub.session.deceasedDateOfBirthMonth = "02";
      requestStub.session.deceasedDateOfBirthYear = "1975";
      requestStub.session.deceasedDateOfDeathDay = "10";
      requestStub.session.deceasedDateOfDeathMonth = "03";
      requestStub.session.deceasedDateOfDeathYear = "2024";
      requestStub.session.deceasedCoronerReference = "COR-123";
      requestStub.session.deceasedFurtherInformation = "Further info";

      requestStub.session.selectedProceeding = {
        proceedingId: "IQPC",
        proceedingName: "Death in police custody",
        matterType: "INQUEST",
      };

      requestStub.session.selectedPublicAuthorities = [
        {
          publicAuthorityId: "Home Office",
          publicAuthorityDescription: "Home Office",
        },
      ];

      applySubmitPortStub.submitApplication.resolves({
        laaReference: "123",
      });

      await confirmationAdaptor.processClientDeclarationForm(
        requestStub,
        responseStub,
      );

      assert.equal(applySubmitPortStub.submitApplication.callCount, 1);

      const submitBody = applySubmitPortStub.submitApplication.getCall(0)
        .args[0] as SubmitApplicationRequest;

      assert.equal(submitBody.client.clientFirstName, "Client");
      assert.equal(submitBody.client.clientLastName, "One");
      assert.equal(submitBody.client.clientLastNameAtBirth, "Birthname");
      assert.equal(submitBody.client.dateOfBirth, "1989-10-05");
      assert.equal(submitBody.client.nationalInsuranceNumber, "AB123456C");
      assert.equal(submitBody.client.previousApplicationAnswer, "YES");
      assert.equal(submitBody.client.prevApplicationReference, "INQ-ABC-DEF");
      assert.equal(submitBody.client.hasNoFixedAbode, false);
      assert.equal(
        submitBody.client.correspondenceAddressSource,
        "USE_PROVIDER_ADDRESS",
      );
      assert.equal(
        Object.prototype.hasOwnProperty.call(
          submitBody.client,
          "correspondenceRecipient",
        ),
        false,
      );

      assert.equal(submitBody.deceased.deceasedFirstName, "Deceased");
      assert.equal(submitBody.deceased.deceasedLastName, "Two");
      assert.equal(submitBody.deceased.deceasedDateOfBirth, "1975-02-01");
      assert.equal(submitBody.deceased.deceasedDateOfDeath, "2024-03-10");
      assert.equal(submitBody.deceased.coronersReference, "COR-123");
      assert.equal(submitBody.deceased.furtherInformation, "Further info");
      assert.equal(submitBody.deceased.clientRelationshipToDeceased, "Spouse");

      assert.deepEqual(submitBody.proceeding, {
        proceedingId: "IQPC",
      });
      assert.deepEqual(submitBody.publicBodies, [
        {
          publicBodyId: "Home Office",
        },
      ]);

      assert.deepEqual(submitBody.provider, {
        officeId: "001",
        emailAddress: "test@example.com",
      });

      assert.equal(requestStub.session.applicationReferenceNumber, "123");

      assert.equal(responseStub.redirect.callCount, 1);
      const redirectArgs = responseStub.redirect.getCall(0).args;
      assert.equal(redirectArgs[0], "/apply/confirmation/success");
      assert.equal(requestStub.session.lastCompletedStepIndex, 19);
    });

    it("omits optional nullable client fields when not in session", async () => {
      requestStub.body["client-declaration-confirmation"] = "true";
      requestStub.session.clientFirstName = "Client";
      requestStub.session.clientLastName = "One";
      requestStub.session.clientDobDay = "05";
      requestStub.session.clientDobMonth = "10";
      requestStub.session.clientDobYear = "1989";
      requestStub.session.selectedOfficeId = "001";
      requestStub.session.providerEmail = "test@example.com";
      requestStub.session.deceasedClientRelationship = "Spouse";

      requestStub.session.deceasedFirstName = "Deceased";
      requestStub.session.deceasedLastName = "Two";
      requestStub.session.deceasedDateOfBirthDay = "01";
      requestStub.session.deceasedDateOfBirthMonth = "02";
      requestStub.session.deceasedDateOfBirthYear = "1975";
      requestStub.session.deceasedDateOfDeathDay = "10";
      requestStub.session.deceasedDateOfDeathMonth = "03";
      requestStub.session.deceasedDateOfDeathYear = "2024";
      requestStub.session.deceasedCoronerReference = "COR-123";
      requestStub.session.deceasedFurtherInformation = "Further info";

      requestStub.session.selectedProceeding = {
        proceedingId: "IQPC",
        proceedingName: "Death in police custody",
        matterType: "INQUEST",
      };

      requestStub.session.selectedPublicAuthorities = [
        {
          publicAuthorityId: "Home Office",
          publicAuthorityDescription: "Home Office",
        },
      ];

      applySubmitPortStub.submitApplication.resolves({
        laaReference: "123",
      });

      await confirmationAdaptor.processClientDeclarationForm(
        requestStub,
        responseStub,
      );

      const submitBody = applySubmitPortStub.submitApplication.getCall(0)
        .args[0] as SubmitApplicationRequest;

      assert.equal(
        Object.prototype.hasOwnProperty.call(
          submitBody.client,
          "clientLastNameAtBirth",
        ),
        false,
      );
      assert.equal(
        Object.prototype.hasOwnProperty.call(
          submitBody.client,
          "nationalInsuranceNumber",
        ),
        false,
      );
      assert.equal(submitBody.client.hasNoFixedAbode, false);
      assert.equal(
        submitBody.client.correspondenceAddressSource,
        "USE_PROVIDER_ADDRESS",
      );
    });

    it("includes specified correspondence address when source is USE_SPECIFIED_ADDRESS", async () => {
      requestStub.body["client-declaration-confirmation"] = "true";
      requestStub.session.clientFirstName = "Client";
      requestStub.session.clientLastName = "One";
      requestStub.session.clientDobDay = "05";
      requestStub.session.clientDobMonth = "10";
      requestStub.session.clientDobYear = "1989";
      requestStub.session.selectedOfficeId = "001";
      requestStub.session.providerEmail = "test@example.com";
      requestStub.session.clientCorrespondenceAddressSource =
        "USE_SPECIFIED_ADDRESS";
      requestStub.session.clientCorrespondenceAddress = {
        addressLine1: "1 Acacia Avenue",
        addressLine2: "Flat 2",
        townOrCity: "London",
        county: "Greater London",
        postcode: "SW1A 1AA",
      };
      requestStub.session.deceasedClientRelationship = "Spouse";

      requestStub.session.deceasedFirstName = "Deceased";
      requestStub.session.deceasedLastName = "Two";
      requestStub.session.deceasedDateOfBirthDay = "01";
      requestStub.session.deceasedDateOfBirthMonth = "02";
      requestStub.session.deceasedDateOfBirthYear = "1975";
      requestStub.session.deceasedDateOfDeathDay = "10";
      requestStub.session.deceasedDateOfDeathMonth = "03";
      requestStub.session.deceasedDateOfDeathYear = "2024";
      requestStub.session.deceasedCoronerReference = "COR-123";
      requestStub.session.deceasedFurtherInformation = "Further info";

      requestStub.session.selectedProceeding = {
        proceedingId: "IQPC",
        proceedingName: "Death in police custody",
        matterType: "INQUEST",
      };

      requestStub.session.selectedPublicAuthorities = [
        {
          publicAuthorityId: "Home Office",
          publicAuthorityDescription: "Home Office",
        },
      ];

      applySubmitPortStub.submitApplication.resolves({
        laaReference: "123",
      });

      await confirmationAdaptor.processClientDeclarationForm(
        requestStub,
        responseStub,
      );

      const submitBody = applySubmitPortStub.submitApplication.getCall(0)
        .args[0] as SubmitApplicationRequest;

      assert.equal(
        submitBody.client.correspondenceAddressSource,
        "USE_SPECIFIED_ADDRESS",
      );
      assert.deepEqual(submitBody.client.correspondenceAddress, {
        addressLine1: "1 Acacia Avenue",
        addressLine2: "Flat 2",
        townOrCity: "London",
        county: "Greater London",
        postcode: "SW1A 1AA",
      });
    });

    it("includes correspondence recipient when set in session", async () => {
      requestStub.body["client-declaration-confirmation"] = "true";
      requestStub.session.clientFirstName = "Client";
      requestStub.session.clientLastName = "One";
      requestStub.session.clientDobDay = "05";
      requestStub.session.clientDobMonth = "10";
      requestStub.session.clientDobYear = "1989";
      requestStub.session.selectedOfficeId = "001";
      requestStub.session.providerEmail = "test@example.com";
      requestStub.session.clientCorrespondenceRecipient = {
        recipientType: "PERSON",
        recipientName: "Jane Doe",
      };
      requestStub.session.deceasedClientRelationship = "Spouse";

      requestStub.session.deceasedFirstName = "Deceased";
      requestStub.session.deceasedLastName = "Two";
      requestStub.session.deceasedDateOfBirthDay = "01";
      requestStub.session.deceasedDateOfBirthMonth = "02";
      requestStub.session.deceasedDateOfBirthYear = "1975";
      requestStub.session.deceasedDateOfDeathDay = "10";
      requestStub.session.deceasedDateOfDeathMonth = "03";
      requestStub.session.deceasedDateOfDeathYear = "2024";
      requestStub.session.deceasedCoronerReference = "COR-123";
      requestStub.session.deceasedFurtherInformation = "Further info";

      requestStub.session.selectedProceeding = {
        proceedingId: "IQPC",
        proceedingName: "Death in police custody",
        matterType: "INQUEST",
      };

      requestStub.session.selectedPublicAuthorities = [
        {
          publicAuthorityId: "Home Office",
          publicAuthorityDescription: "Home Office",
        },
      ];

      applySubmitPortStub.submitApplication.resolves({
        laaReference: "123",
      });

      await confirmationAdaptor.processClientDeclarationForm(
        requestStub,
        responseStub,
      );

      const submitBody = applySubmitPortStub.submitApplication.getCall(0)
        .args[0] as SubmitApplicationRequest;

      assert.deepEqual(submitBody.client.correspondenceRecipient, {
        recipientType: "PERSON",
        recipientName: "Jane Doe",
      });
    });

    it("keeps correspondenceRecipient as null when recipient is the client", async () => {
      requestStub.body["client-declaration-confirmation"] = "true";
      requestStub.session.clientFirstName = "Client";
      requestStub.session.clientLastName = "One";
      requestStub.session.clientDobDay = "05";
      requestStub.session.clientDobMonth = "10";
      requestStub.session.clientDobYear = "1989";
      requestStub.session.selectedOfficeId = "001";
      requestStub.session.providerEmail = "test@example.com";
      requestStub.session.clientCorrespondenceRecipient = null;
      requestStub.session.deceasedClientRelationship = "Spouse";

      requestStub.session.deceasedFirstName = "Deceased";
      requestStub.session.deceasedLastName = "Two";
      requestStub.session.deceasedDateOfBirthDay = "01";
      requestStub.session.deceasedDateOfBirthMonth = "02";
      requestStub.session.deceasedDateOfBirthYear = "1975";
      requestStub.session.deceasedDateOfDeathDay = "10";
      requestStub.session.deceasedDateOfDeathMonth = "03";
      requestStub.session.deceasedDateOfDeathYear = "2024";
      requestStub.session.deceasedCoronerReference = "COR-123";
      requestStub.session.deceasedFurtherInformation = "Further info";

      requestStub.session.selectedProceeding = {
        proceedingId: "IQPC",
        proceedingName: "Death in police custody",
        matterType: "INQUEST",
      };

      requestStub.session.selectedPublicAuthorities = [
        {
          publicAuthorityId: "Home Office",
          publicAuthorityDescription: "Home Office",
        },
      ];

      applySubmitPortStub.submitApplication.resolves({
        laaReference: "123",
      });

      await confirmationAdaptor.processClientDeclarationForm(
        requestStub,
        responseStub,
      );

      const submitBody = applySubmitPortStub.submitApplication.getCall(0)
        .args[0] as SubmitApplicationRequest;

      assert.equal(
        Object.prototype.hasOwnProperty.call(
          submitBody.client,
          "correspondenceRecipient",
        ),
        false,
      );
    });

    it("omits optional nullable client fields when null in session", async () => {
      requestStub.body["client-declaration-confirmation"] = "true";
      requestStub.session.clientFirstName = "Client";
      requestStub.session.clientLastName = "One";
      requestStub.session.clientLastNameAtBirth = null as unknown as string;
      requestStub.session.clientDobDay = "05";
      requestStub.session.clientDobMonth = "10";
      requestStub.session.clientDobYear = "1989";
      requestStub.session.clientNino = null as unknown as string;
      requestStub.session.selectedOfficeId = "001";
      requestStub.session.providerEmail = "test@example.com";
      requestStub.session.deceasedClientRelationship = "Spouse";

      requestStub.session.deceasedFirstName = "Deceased";
      requestStub.session.deceasedLastName = "Two";
      requestStub.session.deceasedDateOfBirthDay = "01";
      requestStub.session.deceasedDateOfBirthMonth = "02";
      requestStub.session.deceasedDateOfBirthYear = "1975";
      requestStub.session.deceasedDateOfDeathDay = "10";
      requestStub.session.deceasedDateOfDeathMonth = "03";
      requestStub.session.deceasedDateOfDeathYear = "2024";
      requestStub.session.deceasedCoronerReference = "COR-123";
      requestStub.session.deceasedFurtherInformation = "Further info";

      requestStub.session.selectedProceeding = {
        proceedingId: "IQPC",
        proceedingName: "Death in police custody",
        matterType: "INQUEST",
      };

      requestStub.session.selectedPublicAuthorities = [
        {
          publicAuthorityId: "Home Office",
          publicAuthorityDescription: "Home Office",
        },
      ];

      applySubmitPortStub.submitApplication.resolves({
        laaReference: "123",
      });

      await confirmationAdaptor.processClientDeclarationForm(
        requestStub,
        responseStub,
      );

      const submitBody = applySubmitPortStub.submitApplication.getCall(0)
        .args[0] as SubmitApplicationRequest;

      assert.equal(
        Object.prototype.hasOwnProperty.call(
          submitBody.client,
          "clientLastNameAtBirth",
        ),
        false,
      );
      assert.equal(
        Object.prototype.hasOwnProperty.call(
          submitBody.client,
          "nationalInsuranceNumber",
        ),
        false,
      );
    });

    it("calls clearFormData on successful submission and sets applicationReferenceNumber in session after", async () => {
      requestStub.body["client-declaration-confirmation"] = "true";
      requestStub.session.clientFirstName = "Client";
      requestStub.session.clientLastName = "One";
      requestStub.session.clientLastNameAtBirth = "Birthname";
      requestStub.session.clientDobDay = "05";
      requestStub.session.clientDobMonth = "10";
      requestStub.session.clientDobYear = "1989";
      requestStub.session.clientNino = "AB123456C";
      requestStub.session.selectedOfficeId = "001";
      requestStub.session.providerEmail = "test@example.com";
      requestStub.session.deceasedClientRelationship = "Spouse";

      requestStub.session.deceasedFirstName = "Deceased";
      requestStub.session.deceasedLastName = "Two";
      requestStub.session.deceasedDateOfBirthDay = "01";
      requestStub.session.deceasedDateOfBirthMonth = "02";
      requestStub.session.deceasedDateOfBirthYear = "1975";
      requestStub.session.deceasedDateOfDeathDay = "10";
      requestStub.session.deceasedDateOfDeathMonth = "03";
      requestStub.session.deceasedDateOfDeathYear = "2024";
      requestStub.session.deceasedCoronerReference = "COR-123";
      requestStub.session.deceasedFurtherInformation = "Further info";

      requestStub.session.selectedProceeding = {
        proceedingId: "IQPC",
        proceedingName: "Death in police custody",
        matterType: "INQUEST",
      };

      requestStub.session.selectedPublicAuthorities = [
        {
          publicAuthorityId: "Home Office",
          publicAuthorityDescription: "Home Office",
        },
      ];

      applySubmitPortStub.submitApplication.resolves({
        laaReference: "123",
      });

      await confirmationAdaptor.processClientDeclarationForm(
        requestStub,
        responseStub,
      );

      assert.ok(
        sessionHelper.clearFormData.calledOnceWithExactly(requestStub, {
          keepFileIds: [testCoronersLetterId],
        }),
      );
      assert.equal(requestStub.session.applicationReferenceNumber, "123");
    });
  });
});
