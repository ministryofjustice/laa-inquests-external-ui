import { strict as assert } from "assert";
import sinon from "sinon";
import { stubInterface, type StubbedInstance } from "ts-sinon";
import type { Request, Response } from "express";
import * as Sentry from "@sentry/node";
import { initSentryWithCapturedEvents } from "#tests/unit/helpers/sentryTestClient.js";
import { v4 as uuidv4 } from "uuid";
import { CoronersLetterAdaptor } from "#src/adaptors/presenters/apply/CoronersLetter/CoronersLetter.adaptor.js";
import type { UploadCoronersLetterUseCase } from "#src/use-cases/apply/coronersLetter/UploadCoronersLetter.useCase.js";
import type { DeleteCoronersLetterUseCase } from "#src/use-cases/apply/coronersLetter/DeleteCoronersLetter.useCase.js";
import type { UploadCoronersLetterValidator } from "#src/adaptors/presenters/apply/CoronersLetter/CoronersLetter.validator.js";
import en from "#src/infrastructure/locales/en.json" with { type: "json" };
import { copy, copyGroup } from "#tests/unit/helpers/copy.js";
import {
  HTTP_BAD_REQUEST,
  HTTP_CREATED,
  HTTP_SERVICE_UNAVAILABLE,
  HTTP_UNPROCESSABLE_CONTENT,
} from "#src/infrastructure/locales/constants.js";

const CORONERS_LETTER_ERROR = copyGroup("forms.coronersLetter.errors");

describe("Coroners Letter adaptor", () => {
  let uploadCoronersLetterUseCase: StubbedInstance<UploadCoronersLetterUseCase>;
  let deleteCoronersLetterUseCase: StubbedInstance<DeleteCoronersLetterUseCase>;
  let formValidator: StubbedInstance<UploadCoronersLetterValidator>;

  const testCoronersLetterId = uuidv4();
  const testCoronersLetterFileName = "test-coroners-letter.pdf";

  beforeEach(() => {
    uploadCoronersLetterUseCase = stubInterface<UploadCoronersLetterUseCase>();
    deleteCoronersLetterUseCase = stubInterface<DeleteCoronersLetterUseCase>();
    formValidator = stubInterface<UploadCoronersLetterValidator>();
    formValidator.validateCoronersLetterSelection.returns({});
    formValidator.validateCoronersLetterUploadFile.returns({});
  });

  function buildAdaptor(): CoronersLetterAdaptor {
    return new CoronersLetterAdaptor(
      formValidator,
      uploadCoronersLetterUseCase,
      deleteCoronersLetterUseCase,
    );
  }

  function buildFile(): Express.Multer.File {
    return {
      buffer: Buffer.from("test-file-content"),
      mimetype: "application/pdf",
      originalname: testCoronersLetterFileName,
      size: 17,
    } as Express.Multer.File;
  }

  describe("renderUploadCoronersLetterForm", () => {
    it("renders the view with no uploaded file and the default back link", () => {
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };

      adaptor.renderUploadCoronersLetterForm(requestStub, responseStub);

      assert.equal(responseStub.render.callCount, 1);
      const [view, viewModel] = responseStub.render.getCall(0)
        .args as unknown as [string, Record<string, unknown>];
      assert.equal(view, "apply/upload-coroners-letter");
      assert.equal(viewModel.csrfToken, "test-token");
      assert.equal(viewModel.uploadedFile, undefined);
      assert.equal(viewModel.backHref, "/apply/public-authority");
    });

    it("renders a single uploaded file from session", () => {
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.coronersLetterId = testCoronersLetterId;
      requestStub.session.coronersLetterFileName = testCoronersLetterFileName;

      adaptor.renderUploadCoronersLetterForm(requestStub, responseStub);

      const [, viewModel] = responseStub.render.getCall(0).args as unknown as [
        string,
        Record<string, unknown>,
      ];
      assert.deepEqual(viewModel.uploadedFile, {
        message: { text: testCoronersLetterFileName },
        fileName: testCoronersLetterId,
        originalFileName: testCoronersLetterFileName,
        deleteButton: { text: "Delete" },
      });
    });

    it("captures check-your-answers origin and sets the check-your-answers back link", () => {
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      requestStub.query = { from: "check-your-answers" };

      adaptor.renderUploadCoronersLetterForm(requestStub, responseStub);

      assert.equal(requestStub.session.returnToApplyCheckYourAnswers, true);
      const [, viewModel] = responseStub.render.getCall(0).args as unknown as [
        string,
        Record<string, unknown>,
      ];
      assert.equal(viewModel.backHref, "/apply/check-your-answers");
    });
  });

  describe("processCoronersLetterContinue", () => {
    it("re-renders with errors when no coroner's letter has been uploaded", () => {
      formValidator.validateCoronersLetterSelection.returns({
        coronersLetterError: { text: CORONERS_LETTER_ERROR.NO_FILE_CHOSEN },
      });
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };

      adaptor.processCoronersLetterContinue(requestStub, responseStub);

      assert.equal(responseStub.render.callCount, 1);
      const [view, viewModel] = responseStub.render.getCall(0)
        .args as unknown as [string, Record<string, unknown>];
      assert.equal(view, "apply/upload-coroners-letter");
      assert.deepEqual(viewModel.errorSummaries, {
        coronersLetterError: { text: CORONERS_LETTER_ERROR.NO_FILE_CHOSEN },
      });
      assert.equal(responseStub.redirect.callCount, 0);
    });

    it("redirects to check your answers when a coroner's letter has been uploaded", () => {
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      requestStub.session.coronersLetterId = testCoronersLetterId;
      requestStub.session.returnToApplyCheckYourAnswers = true;

      adaptor.processCoronersLetterContinue(requestStub, responseStub);

      assert.equal(
        responseStub.redirect.getCall(0).args[0],
        "/apply/check-your-answers",
      );
      assert.equal(
        requestStub.session.returnToApplyCheckYourAnswers,
        undefined,
      );
      assert.equal(requestStub.session.lastCompletedStepIndex, 17);
    });
  });

  describe("processCoronersLetterUpload", () => {
    it("returns a validation error as JSON when the file is invalid", async () => {
      formValidator.validateCoronersLetterUploadFile.returns({
        coronersLetterError: { text: CORONERS_LETTER_ERROR.INVALID_FILE_TYPE },
      });
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      responseStub.status.returns(responseStub);
      requestStub.file = buildFile();

      await adaptor.processCoronersLetterUpload(requestStub, responseStub);

      assert.equal(
        responseStub.status.getCall(0).args[0],
        HTTP_UNPROCESSABLE_CONTENT,
      );
      assert.equal(
        (responseStub.json.getCall(0).args[0] as { error: { message: string } })
          .error.message,
        CORONERS_LETTER_ERROR.INVALID_FILE_TYPE,
      );
    });

    it("reports a JS validation failure to Sentry with the 422 status", async () => {
      const capturedEvents = initSentryWithCapturedEvents();
      formValidator.validateCoronersLetterUploadFile.returns({
        coronersLetterError: { text: CORONERS_LETTER_ERROR.INVALID_FILE_TYPE },
      });
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      responseStub.status.returns(responseStub);
      requestStub.file = buildFile();

      await buildAdaptor().processCoronersLetterUpload(
        requestStub,
        responseStub,
      );
      await Sentry.flush();
      await Sentry.close();

      assert.equal(capturedEvents.length, 1);
      assert.deepEqual(capturedEvents[0].tags, {
        status_code: HTTP_UNPROCESSABLE_CONTENT,
        event: "apply_coroners_letter_upload_validation_failed",
        route: "/apply/upload-coroners-letter/upload",
        no_js_upload: false,
      });
      assert.ok(
        !JSON.stringify(capturedEvents).includes(testCoronersLetterFileName),
      );
    });

    it("reports a no-JS validation failure to Sentry with the 400 status", async () => {
      const capturedEvents = initSentryWithCapturedEvents();
      formValidator.validateCoronersLetterUploadFile.returns({
        coronersLetterError: { text: CORONERS_LETTER_ERROR.NO_FILE_CHOSEN },
      });
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      responseStub.status.returns(responseStub);
      requestStub.body = { uploadMode: "html" };

      await buildAdaptor().processCoronersLetterUpload(
        requestStub,
        responseStub,
      );
      await Sentry.flush();
      await Sentry.close();

      assert.equal(capturedEvents.length, 1);
      assert.equal(
        (capturedEvents[0].tags as Record<string, unknown>).status_code,
        HTTP_BAD_REQUEST,
      );
      assert.equal(
        (capturedEvents[0].tags as Record<string, unknown>).no_js_upload,
        true,
      );
    });

    it("preserves a CSRF token when re-rendering an invalid HTML upload", async () => {
      formValidator.validateCoronersLetterUploadFile.returns({
        coronersLetterError: { text: CORONERS_LETTER_ERROR.NO_FILE_CHOSEN },
      });
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = {};
      responseStub.status.returns(responseStub);
      requestStub.body = { uploadMode: "html" };
      const request: Request = requestStub;
      request.csrfToken = () => "request-csrf-token";

      await buildAdaptor().processCoronersLetterUpload(
        requestStub,
        responseStub,
      );

      assert.equal(responseStub.render.callCount, 1);
      const [, viewModel] = responseStub.render.firstCall.args as unknown as [
        string,
        Record<string, unknown>,
      ];
      assert.equal(viewModel.csrfToken, "request-csrf-token");
    });

    it("stores the uploaded letter in session and returns 201 on success", async () => {
      uploadCoronersLetterUseCase.execute.resolves({
        status: "SUCCESS",
        coronersLetterId: testCoronersLetterId,
        coronersLetterFileName: testCoronersLetterFileName,
      });
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      responseStub.status.returns(responseStub);
      requestStub.file = buildFile();
      requestStub.session.save = ((callback: (err?: Error) => void): void => {
        callback();
      }) as Request["session"]["save"];

      await adaptor.processCoronersLetterUpload(requestStub, responseStub);

      assert.equal(responseStub.status.getCall(0).args[0], HTTP_CREATED);
      assert.deepEqual(
        (
          responseStub.json.getCall(0).args[0] as {
            success: { messageText: string; messageHtml: string };
          }
        ).success,
        {
          messageText: copy("common.fileUpload.uploaded", {
            filename: testCoronersLetterFileName,
          }),
          messageHtml: copy("common.fileUpload.uploaded", {
            filename: testCoronersLetterFileName,
          }),
        },
      );
      assert.equal(requestStub.session.coronersLetterId, testCoronersLetterId);
      assert.equal(
        requestStub.session.coronersLetterFileName,
        testCoronersLetterFileName,
      );
    });

    it("returns a service unavailable error when the upload fails", async () => {
      uploadCoronersLetterUseCase.execute.resolves({
        status: "UPLOAD_REJECTED",
      });
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      responseStub.status.returns(responseStub);
      requestStub.file = buildFile();

      await adaptor.processCoronersLetterUpload(requestStub, responseStub);

      assert.equal(
        responseStub.status.getCall(0).args[0],
        HTTP_SERVICE_UNAVAILABLE,
      );
      assert.equal(
        (responseStub.json.getCall(0).args[0] as { error: { message: string } })
          .error.message,
        en.pages.error.serviceUnavailable,
      );
    });

    it("waits for successful file save into the session before redirecting a successful HTML upload", async () => {
      uploadCoronersLetterUseCase.execute.resolves({
        status: "SUCCESS",
        coronersLetterId: testCoronersLetterId,
        coronersLetterFileName: testCoronersLetterFileName,
      });
      const requestStub = stubInterface<Request>();
      const responseStub = stubInterface<Response>();
      requestStub.file = buildFile();
      requestStub.body = { uploadMode: "html" };
      let saveSession: (err?: Error) => void = () => {};
      requestStub.session.save = ((callback: (err?: Error) => void): void => {
        saveSession = callback;
      }) as Request["session"]["save"];

      const upload = buildAdaptor().processCoronersLetterUpload(
        requestStub,
        responseStub,
      );
      await Promise.resolve();
      assert.equal(responseStub.redirect.callCount, 0);
      saveSession();
      await upload;
      assert.equal(
        responseStub.redirect.firstCall.args[0],
        "/apply/upload-coroners-letter",
      );
    });

    it("does not redirect after an uploaded file cannot be saved to the session", async () => {
      uploadCoronersLetterUseCase.execute.resolves({
        status: "SUCCESS",
        coronersLetterId: testCoronersLetterId,
        coronersLetterFileName: testCoronersLetterFileName,
      });
      const requestStub = stubInterface<Request>();
      const responseStub = stubInterface<Response>();
      requestStub.file = buildFile();
      requestStub.body = { uploadMode: "html" };
      const sessionError = new Error("Session persistence failed");
      requestStub.session.save = sinon.stub().callsArgWith(0, sessionError);

      await assert.rejects(
        buildAdaptor().processCoronersLetterUpload(requestStub, responseStub),
        (error: unknown) => error === sessionError,
      );
      assert.equal(responseStub.redirect.callCount, 0);
    });

    it("renders the 500 page when an HTML upload is rejected", async () => {
      uploadCoronersLetterUseCase.execute.resolves({
        status: "UPLOAD_REJECTED",
      });
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.status.returns(responseStub);
      requestStub.file = buildFile();
      requestStub.body = { uploadMode: "html" };

      await buildAdaptor().processCoronersLetterUpload(
        requestStub,
        responseStub,
      );

      assert.equal(responseStub.status.firstCall.args[0], 500);
      assert.equal(responseStub.render.firstCall.args[0], "main/error");
      assert.deepEqual(responseStub.render.firstCall.args[1], {
        status: 500,
        message: en.pages.error.internalServerError,
      });
    });

    it("returns the virus error message as JSON when the scan is positive", async () => {
      uploadCoronersLetterUseCase.execute.resolves({
        status: "FILE_SCAN_FOUND_VIRUS",
      });
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      responseStub.status.returns(responseStub);
      requestStub.file = buildFile();

      await adaptor.processCoronersLetterUpload(requestStub, responseStub);

      assert.equal(
        (responseStub.json.getCall(0).args[0] as { error: { message: string } })
          .error.message,
        copy("forms.coronersLetter.errors.FILE_SCAN_FOUND_VIRUS", {
          filename: "test-coroners-letter.pdf",
        }),
      );
    });
  });

  describe("processCoronersLetterDelete missing file id reporting", () => {
    const buildStubs = (): {
      requestStub: StubbedInstance<Request>;
      responseStub: StubbedInstance<Response>;
    } => {
      const requestStub = stubInterface<Request>();
      requestStub.body = {};
      const responseStub = stubInterface<Response>();
      responseStub.locals = { csrfToken: "test-token" };
      responseStub.status.returns(responseStub);
      return { requestStub, responseStub };
    };

    it("reports a JS delete without a file id to Sentry with the 400 status", async () => {
      const capturedEvents = initSentryWithCapturedEvents();
      const { requestStub, responseStub } = buildStubs();

      await buildAdaptor().processCoronersLetterDelete(
        requestStub,
        responseStub,
      );
      await Sentry.flush();
      await Sentry.close();

      assert.equal(capturedEvents.length, 1);
      assert.deepEqual(capturedEvents[0].tags, {
        status_code: 400,
        event: "apply_coroners_letter_delete_missing_file_id",
        route: "/apply/upload-coroners-letter/delete",
        no_js_upload: false,
      });
    });

    it("reports a no-JS delete without a file id to Sentry with the 400 status", async () => {
      const capturedEvents = initSentryWithCapturedEvents();
      const { requestStub, responseStub } = buildStubs();

      await buildAdaptor().processCoronersLetterDeleteNoJs(
        requestStub,
        responseStub,
      );
      await Sentry.flush();
      await Sentry.close();

      assert.equal(capturedEvents.length, 1);
      assert.deepEqual(capturedEvents[0].tags, {
        status_code: 400,
        event: "apply_coroners_letter_delete_missing_file_id",
        route: "/apply/upload-coroners-letter/upload",
        no_js_upload: true,
      });
    });
  });

  describe("processCoronersLetterDelete", () => {
    it("returns 400 when no file identifier is provided", async () => {
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.status.returns(responseStub);
      requestStub.body = {};

      await adaptor.processCoronersLetterDelete(requestStub, responseStub);

      assert.equal(responseStub.status.getCall(0).args[0], HTTP_BAD_REQUEST);
    });

    it("clears the session and returns success when the delete succeeds", async () => {
      deleteCoronersLetterUseCase.execute.resolves({ status: "SUCCESS" });
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.status.returns(responseStub);
      requestStub.body = { delete: testCoronersLetterId };
      requestStub.session.coronersLetterId = testCoronersLetterId;
      requestStub.session.coronersLetterFileName = testCoronersLetterFileName;

      await adaptor.processCoronersLetterDelete(requestStub, responseStub);

      assert.deepEqual(deleteCoronersLetterUseCase.execute.getCall(0).args[0], {
        coronersLetterId: testCoronersLetterId,
        accessToken: undefined,
      });
      assert.equal(requestStub.session.coronersLetterId, undefined);
      assert.equal(requestStub.session.coronersLetterFileName, undefined);
      assert.equal(responseStub.json.getCall(0).args[0].success, true);
    });
  });
});
