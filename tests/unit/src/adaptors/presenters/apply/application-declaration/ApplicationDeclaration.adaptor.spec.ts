import { strict as assert } from "assert";
import { stubInterface } from "ts-sinon";
import type { Request, Response } from "express";
import { ValidateBeforeYouStartDeclarationUseCase } from "#src/use-cases/common/validateDeclaration/ValidateBeforeYouStartDeclaration.useCase.js";
import { ApplicationDeclarationAdaptor } from "#src/adaptors/presenters/apply/ApplicationDeclaration/ApplicationDeclaration.adaptor.js";
import * as journeyStepHelper from "#src/adaptors/presenters/utils/journeyStepHelper.js";
import type { JourneySession } from "#src/adaptors/presenters/utils/JourneySession.js";
import { copy } from "#tests/unit/helpers/copy.js";

function buildAdaptor(
  journeySession: JourneySession = stubInterface<JourneySession>(),
) {
  const validateApplicationDeclarationUseCase =
    new ValidateBeforeYouStartDeclarationUseCase();
  return new ApplicationDeclarationAdaptor(
    validateApplicationDeclarationUseCase,
    journeySession,
  );
}

describe("ApplicationDeclaration adaptor", () => {
  describe("startNewApplication", () => {
    it("clears the application data, deletes unsubmitted evidence files and redirects to /apply", async () => {
      const journeySession = stubInterface<JourneySession>();
      const adaptor = buildAdaptor(journeySession);
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      await adaptor.startNewApplication(requestStub, responseStub);

      assert.ok(
        journeySession.clearFormDataAndDeleteEvidenceFiles.calledOnceWith(
          requestStub,
        ),
      );
      assert.ok(
        journeySession.clearFormDataAndDeleteEvidenceFiles.calledBefore(
          responseStub.redirect,
        ),
      );
      assert.deepEqual(responseStub.redirect.getCall(0).args, ["/apply"]);
    });
  });

  describe("renderForm", () => {
    it("renders the application declaration form", () => {
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };

      adaptor.renderForm(requestStub, responseStub);

      assert.equal(responseStub.render.callCount, 1);
      const renderArgs = responseStub.render.getCall(0).args;
      assert.equal(renderArgs[0], "apply/application-declaration");
      assert.equal(
        (renderArgs[1] as unknown as Record<string, unknown>).csrfToken,
        "test-token",
      );
    });
  });

  describe("processForm", () => {
    it("re-renders form with error when application declaration is not checked", () => {
      const adaptor = buildAdaptor();

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.body = { "application-declaration-confirmation": "" };

      adaptor.processForm(requestStub, responseStub);

      assert.equal(responseStub.render.callCount, 1);
      const renderArgs = responseStub.render.getCall(0).args;
      assert.equal(renderArgs[0], "apply/application-declaration");
      assert.deepEqual(
        (renderArgs[1] as unknown as Record<string, unknown>).errorSummaries,
        {
          noDeclarationConfirmation: {
            text: copy(
              "forms.beforeYouStartDeclaration.errors.NO_CONFIRMATION",
            ),
          },
        },
      );
      assert.equal(responseStub.redirect.callCount, 0);
    });

    it("saves application declaration confirmation to session and redirects to /apply/office-accounts when valid", () => {
      const adaptor = buildAdaptor();

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.body = { "application-declaration-confirmation": "true" };

      adaptor.processForm(requestStub, responseStub);

      assert.equal(requestStub.session.applicationDeclaration, true);
      assert.equal(responseStub.redirect.callCount, 1);
      const [redirectUrl] = responseStub.redirect.getCall(0).args;
      assert.equal(redirectUrl, "/apply/office-accounts");
      assert.equal(responseStub.render.callCount, 0);
      assert.equal(requestStub.session.lastCompletedStepIndex, 0);
    });

    it("clears the previous application reference number when starting a new application", () => {
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      requestStub.body = { "application-declaration-confirmation": "true" };
      requestStub.session.applicationReferenceNumber = "L-ABC-123";

      adaptor.processForm(requestStub, responseStub);

      assert.equal(requestStub.session.applicationReferenceNumber, undefined);
    });

    it("gives each new application its own id", () => {
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      requestStub.body = { "application-declaration-confirmation": "true" };

      adaptor.processForm(requestStub, responseStub);
      const firstApplicationId = requestStub.session.applicationId;
      adaptor.processForm(requestStub, responseStub);

      assert.equal(typeof firstApplicationId, "string");
      assert.notEqual(requestStub.session.applicationId, firstApplicationId);
    });
  });
});
