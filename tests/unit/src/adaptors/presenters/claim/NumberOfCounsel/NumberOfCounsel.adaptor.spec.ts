import { strict as assert } from "assert";
import { stubInterface } from "ts-sinon";
import type { Request, Response } from "express";
import { NumberOfCounselAdaptor } from "#src/adaptors/presenters/claim/NumberOfCounsel/NumberOfCounsel.adaptor.js";
import { NumberOfCounselValidator } from "#src/adaptors/presenters/claim/NumberOfCounsel/NumberOfCounsel.validator.js";
import { copyGroup } from "#tests/unit/helpers/copy.js";

const NUMBER_OF_COUNSEL_ERROR = copyGroup("forms.numberOfCounsel.errors");

describe("NumberOfCounsel adaptor", () => {
  describe("renderForm", () => {
    it("renders the number of counsel form with the session selection", () => {
      const adaptor = new NumberOfCounselAdaptor(
        new NumberOfCounselValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = { numberOfCounsel: "2" };

      adaptor.renderForm(requestStub, responseStub);

      assert.equal(responseStub.render.callCount, 1);
      const renderArgs = responseStub.render.getCall(0).args;
      assert.equal(renderArgs[0], "claim/number-of-counsel");
      const viewModel = renderArgs[1] as unknown as Record<string, unknown>;
      assert.equal(viewModel.csrfToken, "test-token");
      assert.equal(viewModel.numberOfCounsel, "2");
      assert.equal(viewModel.backHref, "/claim/upload-evidence");
    });

    it("sets returnToCheckYourAnswers flag and back link when from=check-your-answers is present", () => {
      const adaptor = new NumberOfCounselAdaptor(
        new NumberOfCounselValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.query = { from: "check-your-answers" };
      requestStub.session.claim = { numberOfCounsel: "2" };

      adaptor.renderForm(requestStub, responseStub);

      assert.equal(requestStub.session.claim.returnToCheckYourAnswers, true);
      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, unknown>;
      assert.equal(viewModel.backHref, "/claim/check-your-answers");
    });
  });

  describe("processForm", () => {
    it("re-renders the form with an error when no number of counsel is selected", () => {
      const adaptor = new NumberOfCounselAdaptor(
        new NumberOfCounselValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.body = {};

      adaptor.processForm(requestStub, responseStub);

      assert.equal(responseStub.render.callCount, 1);
      const renderArgs = responseStub.render.getCall(0).args;
      assert.equal(renderArgs[0], "claim/number-of-counsel");
      assert.deepEqual(
        (renderArgs[1] as unknown as Record<string, unknown>).errorSummaries,
        {
          numberOfCounselInputError: {
            text: NUMBER_OF_COUNSEL_ERROR.MISSING_NUMBER_OF_COUNSEL,
          },
        },
      );
      assert.equal(responseStub.redirect.callCount, 0);
    });

    it("saves the number of counsel and continues to /claim/last-working-date when 0 is selected", () => {
      const adaptor = new NumberOfCounselAdaptor(
        new NumberOfCounselValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.body = { "number-of-counsel": "0" };
      requestStub.session.claim = {};

      adaptor.processForm(requestStub, responseStub);

      assert.ok(requestStub.session.claim);
      assert.equal(requestStub.session.claim.numberOfCounsel, "0");
      assert.equal(responseStub.redirect.callCount, 1);
      const [redirectUrl] = responseStub.redirect.getCall(0).args;
      assert.equal(redirectUrl, "/claim/last-working-date");
      assert.equal(requestStub.session.lastCompletedStepIndex, 10);
      assert.equal(responseStub.render.callCount, 0);
    });

    it("saves the number of counsel and redirects to /claim/counsel-pay-confirmation when more than 0 is selected", () => {
      const adaptor = new NumberOfCounselAdaptor(
        new NumberOfCounselValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.body = { "number-of-counsel": "3" };
      requestStub.session.claim = {};

      adaptor.processForm(requestStub, responseStub);

      assert.ok(requestStub.session.claim);
      assert.equal(requestStub.session.claim.numberOfCounsel, "3");
      assert.equal(responseStub.redirect.callCount, 1);
      const [redirectUrl] = responseStub.redirect.getCall(0).args;
      assert.equal(redirectUrl, "/claim/counsel-pay-confirmation");
      assert.equal(requestStub.session.lastCompletedStepIndex, 9);
      assert.equal(responseStub.render.callCount, 0);
    });

    it("routes to /claim/counsel-pay-confirmation and preserves the flag when changing from zero to a non-zero value that has no paid confirmation yet", () => {
      const adaptor = new NumberOfCounselAdaptor(
        new NumberOfCounselValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.body = { "number-of-counsel": "3" };
      requestStub.session.claim = {
        numberOfCounsel: "0",
        returnToCheckYourAnswers: true,
      };

      adaptor.processForm(requestStub, responseStub);

      assert.equal(requestStub.session.claim.numberOfCounsel, "3");
      assert.equal(requestStub.session.claim.returnToCheckYourAnswers, true);
      const [redirectUrl] = responseStub.redirect.getCall(0).args;
      assert.equal(redirectUrl, "/claim/counsel-pay-confirmation");
      assert.equal(requestStub.session.lastCompletedStepIndex, 9);
    });

    it("redirects back to /claim/check-your-answers and clears the flag when a non-zero value already has a paid confirmation", () => {
      const adaptor = new NumberOfCounselAdaptor(
        new NumberOfCounselValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.body = { "number-of-counsel": "3" };
      requestStub.session.claim = {
        numberOfCounsel: "2",
        counselBillsPaid: true,
        returnToCheckYourAnswers: true,
      };

      adaptor.processForm(requestStub, responseStub);

      assert.equal(requestStub.session.claim.numberOfCounsel, "3");
      assert.equal(
        requestStub.session.claim.returnToCheckYourAnswers,
        undefined,
      );
      const [redirectUrl] = responseStub.redirect.getCall(0).args;
      assert.equal(redirectUrl, "/claim/check-your-answers");
      assert.equal(requestStub.session.lastCompletedStepIndex, 17);
    });

    it("clears any paid confirmation and returns to check your answers when changing to zero counsel", () => {
      const adaptor = new NumberOfCounselAdaptor(
        new NumberOfCounselValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.body = { "number-of-counsel": "0" };
      requestStub.session.claim = {
        numberOfCounsel: "2",
        counselBillsPaid: true,
        returnToCheckYourAnswers: true,
      };

      adaptor.processForm(requestStub, responseStub);

      assert.equal(requestStub.session.claim.numberOfCounsel, "0");
      assert.equal(requestStub.session.claim.counselBillsPaid, undefined);
      assert.equal(
        requestStub.session.claim.returnToCheckYourAnswers,
        undefined,
      );
      const [redirectUrl] = responseStub.redirect.getCall(0).args;
      assert.equal(redirectUrl, "/claim/check-your-answers");
      assert.equal(requestStub.session.lastCompletedStepIndex, 17);
    });
  });
});
