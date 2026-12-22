import { strict as assert } from "assert";
import { stubInterface } from "ts-sinon";
import type { Request, Response } from "express";
import { LastWorkingDateAdaptor } from "#src/adaptors/presenters/claim/LastWorkingDate/LastWorkingDate.adaptor.js";
import { LastWorkingDateValidator } from "#src/adaptors/presenters/claim/LastWorkingDate/LastWorkingDate.validator.js";
import { copyGroup } from "#tests/unit/helpers/copy.js";

const LAST_WORKING_DATE_ERROR = copyGroup("forms.lastWorkingDate.errors");

describe("LastWorkingDate adaptor", () => {
  describe("renderForm", () => {
    it("renders the last working date form with csrf token", () => {
      const adaptor = new LastWorkingDateAdaptor(
        new LastWorkingDateValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {};

      adaptor.renderForm(requestStub, responseStub);

      assert.equal(responseStub.render.callCount, 1);
      const renderArgs = responseStub.render.getCall(0).args;
      assert.equal(renderArgs[0], "claim/last-working-date");
      const viewModel = renderArgs[1] as unknown as Record<string, unknown>;
      assert.equal(viewModel.csrfToken, "test-token");
    });

    it("renders the form with the back link set to counsel-pay-confirmation", () => {
      const adaptor = new LastWorkingDateAdaptor(
        new LastWorkingDateValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {};
      requestStub.query = {};

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, unknown>;
      assert.equal(viewModel.backHref, "/claim/counsel-pay-confirmation");
    });

    it("renders the form with the back link set to number-of-counsel when zero counsel was selected", () => {
      const adaptor = new LastWorkingDateAdaptor(
        new LastWorkingDateValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = { numberOfCounsel: "0" };
      requestStub.query = {};

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, unknown>;
      assert.equal(viewModel.backHref, "/claim/number-of-counsel");
    });

    it("renders the form with the back link set to check-your-answers when from=check-your-answers", () => {
      const adaptor = new LastWorkingDateAdaptor(
        new LastWorkingDateValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {};
      requestStub.query = { from: "check-your-answers" };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, unknown>;
      assert.equal(viewModel.backHref, "/claim/check-your-answers");
      assert.equal(requestStub.session.claim.returnToCheckYourAnswers, true);
    });

    it("renders the form with existing session values pre-populated", () => {
      const adaptor = new LastWorkingDateAdaptor(
        new LastWorkingDateValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {
        lastWorkingDateDay: "21",
        lastWorkingDateMonth: "3",
        lastWorkingDateYear: "2026",
      };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, unknown>;
      const lastWorkingDate = viewModel.lastWorkingDate as Record<
        string,
        unknown
      >;
      assert.equal(lastWorkingDate.day, "21");
      assert.equal(lastWorkingDate.month, "3");
      assert.equal(lastWorkingDate.year, "2026");
    });
  });

  describe("processForm", () => {
    it("saves the last working date to session and redirects to /claim/inquest-outcome when date is in the past and not from check-your-answers", () => {
      const adaptor = new LastWorkingDateAdaptor(
        new LastWorkingDateValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {};
      requestStub.body = {
        "last-working-date-day": "21",
        "last-working-date-month": "3",
        "last-working-date-year": "2026",
      };

      adaptor.processForm(requestStub, responseStub);

      assert.equal(requestStub.session.claim.lastWorkingDateDay, "21");
      assert.equal(requestStub.session.claim.lastWorkingDateMonth, "3");
      assert.equal(requestStub.session.claim.lastWorkingDateYear, "2026");
      assert.equal(responseStub.redirect.callCount, 1);
      const [redirectUrl] = responseStub.redirect.getCall(0).args;
      assert.equal(redirectUrl, "/claim/inquest-outcome");
      assert.equal(requestStub.session.lastCompletedStepIndex, 11);
      assert.equal(responseStub.render.callCount, 0);
    });

    it("strips whitespace from date parts before validating and saving", () => {
      const adaptor = new LastWorkingDateAdaptor(
        new LastWorkingDateValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {};
      requestStub.body = {
        "last-working-date-day": "21 ",
        "last-working-date-month": " 3",
        "last-working-date-year": " 2026 ",
      };

      adaptor.processForm(requestStub, responseStub);

      assert.equal(requestStub.session.claim.lastWorkingDateDay, "21");
      assert.equal(requestStub.session.claim.lastWorkingDateMonth, "3");
      assert.equal(requestStub.session.claim.lastWorkingDateYear, "2026");
      assert.equal(
        responseStub.redirect.getCall(0).args[0],
        "/claim/inquest-outcome",
      );
    });

    it("redirects to /claim/check-your-answers when returnToCheckYourAnswers flag is set", () => {
      const adaptor = new LastWorkingDateAdaptor(
        new LastWorkingDateValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = { returnToCheckYourAnswers: true };
      requestStub.body = {
        "last-working-date-day": "21",
        "last-working-date-month": "3",
        "last-working-date-year": "2026",
      };

      adaptor.processForm(requestStub, responseStub);

      assert.equal(responseStub.redirect.callCount, 1);
      const [redirectUrl] = responseStub.redirect.getCall(0).args;
      assert.equal(redirectUrl, "/claim/check-your-answers");
      assert.equal(requestStub.session.lastCompletedStepIndex, 17);
    });

    it("preserves existing claim session data when saving the last working date", () => {
      const adaptor = new LastWorkingDateAdaptor(
        new LastWorkingDateValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = { type: "FINAL_BILL", subtype: "POA" };
      requestStub.body = {
        "last-working-date-day": "1",
        "last-working-date-month": "6",
        "last-working-date-year": "2025",
      };

      adaptor.processForm(requestStub, responseStub);

      assert.equal(requestStub.session.claim.type, "FINAL_BILL");
      assert.equal(requestStub.session.claim.subtype, "POA");
      assert.equal(requestStub.session.claim.lastWorkingDateDay, "1");
      assert.equal(requestStub.session.claim.lastWorkingDateMonth, "6");
      assert.equal(requestStub.session.claim.lastWorkingDateYear, "2025");
    });

    it("re-renders the form with an error when the date is empty", () => {
      const adaptor = new LastWorkingDateAdaptor(
        new LastWorkingDateValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {};
      requestStub.body = {
        "last-working-date-day": "",
        "last-working-date-month": "",
        "last-working-date-year": "",
      };

      adaptor.processForm(requestStub, responseStub);

      assert.equal(responseStub.render.callCount, 1);
      const renderArgs = responseStub.render.getCall(0).args;
      assert.equal(renderArgs[0], "claim/last-working-date");
      const viewModel = renderArgs[1] as unknown as Record<string, unknown>;
      assert.deepEqual(
        (viewModel.errorSummaries as Record<string, unknown>)
          .lastWorkingDateInputError,
        { text: LAST_WORKING_DATE_ERROR.MISSING_LAST_WORKING_DATE },
      );
      assert.equal(responseStub.redirect.callCount, 0);
    });

    it("redirects to /claim/inquest-outcome page when the date of the last working date is today", () => {
      const adaptor = new LastWorkingDateAdaptor(
        new LastWorkingDateValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      const today = new Date();
      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {};
      requestStub.body = {
        "last-working-date-day": String(today.getDate()),
        "last-working-date-month": String(today.getMonth() + 1),
        "last-working-date-year": String(today.getFullYear()),
      };

      adaptor.processForm(requestStub, responseStub);

      const [redirectUrl] = responseStub.redirect.getCall(0).args;
      assert.equal(redirectUrl, "/claim/inquest-outcome");
      assert.equal(requestStub.session.lastCompletedStepIndex, 11);
      assert.equal(responseStub.render.callCount, 0);
    });

    it("re-renders the form with an error when the date is in the future", () => {
      const adaptor = new LastWorkingDateAdaptor(
        new LastWorkingDateValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {};
      requestStub.body = {
        "last-working-date-day": "1",
        "last-working-date-month": "1",
        "last-working-date-year": "2099",
      };

      adaptor.processForm(requestStub, responseStub);

      assert.equal(responseStub.render.callCount, 1);
      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, unknown>;
      assert.deepEqual(
        (viewModel.errorSummaries as Record<string, unknown>)
          .lastWorkingDateInputError,
        { text: LAST_WORKING_DATE_ERROR.FUTURE_LAST_WORKING_DATE },
      );
      assert.equal(responseStub.redirect.callCount, 0);
    });

    it("re-renders the form with submitted values when validation fails", () => {
      const adaptor = new LastWorkingDateAdaptor(
        new LastWorkingDateValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {};
      requestStub.body = {
        "last-working-date-day": "32",
        "last-working-date-month": "13",
        "last-working-date-year": "2025",
      };

      adaptor.processForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, unknown>;
      const lastWorkingDate = viewModel.lastWorkingDate as Record<
        string,
        unknown
      >;
      assert.equal(lastWorkingDate.day, "32");
      assert.equal(lastWorkingDate.month, "13");
      assert.equal(lastWorkingDate.year, "2025");
    });

    it("includes the correct back link when re-rendering with validation errors from check-your-answers", () => {
      const adaptor = new LastWorkingDateAdaptor(
        new LastWorkingDateValidator(),
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = { returnToCheckYourAnswers: true };
      requestStub.body = {
        "last-working-date-day": "32",
        "last-working-date-month": "13",
        "last-working-date-year": "2025",
      };

      adaptor.processForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, unknown>;
      assert.equal(viewModel.backHref, "/claim/check-your-answers");
    });
  });
});
