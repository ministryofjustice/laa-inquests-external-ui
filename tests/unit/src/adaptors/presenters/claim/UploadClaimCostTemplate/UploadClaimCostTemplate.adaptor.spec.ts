import { strict as assert } from "assert";
import { stubInterface, type StubbedInstance } from "ts-sinon";
import type { Request, Response } from "express";
import * as Sentry from "@sentry/node";
import { initSentryWithCapturedEvents } from "#tests/unit/helpers/sentryTestClient.js";
import { UploadClaimCostTemplateAdaptor } from "#src/adaptors/presenters/claim/UploadClaimCostTemplate/UploadClaimCostTemplate.adaptor.js";
import type { UploadEvidenceUseCase } from "#src/use-cases/claim/UploadEvidence.useCase.js";
import type { DeleteEvidenceUseCase } from "#src/use-cases/claim/DeleteEvidence.useCase.js";
import type { UploadClaimCostTemplateValidator } from "#src/adaptors/presenters/claim/UploadClaimCostTemplate/UploadClaimCostTemplate.validator.js";
import { copy, copyGroup } from "#tests/unit/helpers/copy.js";
import {
  HTTP_BAD_REQUEST,
  HTTP_CREATED,
  HTTP_SERVICE_UNAVAILABLE,
  HTTP_UNPROCESSABLE_CONTENT,
} from "#src/infrastructure/locales/constants.js";

const CLAIM_COST_TEMPLATE_ERROR = copyGroup(
  "forms.uploadClaimCostTemplate.errors",
);
const templateError = (code: string, filename: string): string =>
  copy(`forms.uploadClaimCostTemplate.errors.${code}`, { filename });

describe("UploadClaimCostTemplate adaptor", () => {
  let uploadEvidenceUseCase: StubbedInstance<UploadEvidenceUseCase>;
  let deleteEvidenceUseCase: StubbedInstance<DeleteEvidenceUseCase>;
  let formValidator: StubbedInstance<UploadClaimCostTemplateValidator>;

  beforeEach(() => {
    uploadEvidenceUseCase = stubInterface<UploadEvidenceUseCase>();
    deleteEvidenceUseCase = stubInterface<DeleteEvidenceUseCase>();
    formValidator = stubInterface<UploadClaimCostTemplateValidator>();
    formValidator.validateTemplateSelection.returns({});
    formValidator.validateTemplateUploadFile.returns({});
  });

  function buildAdaptor(): UploadClaimCostTemplateAdaptor {
    return new UploadClaimCostTemplateAdaptor(
      formValidator,
      uploadEvidenceUseCase,
      deleteEvidenceUseCase,
    );
  }

  describe("renderForm", () => {
    it("renders the claim cost template view with no uploaded file", () => {
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };

      adaptor.renderForm(requestStub, responseStub);

      assert.equal(responseStub.render.callCount, 1);
      const [view, viewModel] = responseStub.render.getCall(0)
        .args as unknown as [string, Record<string, unknown>];
      assert.equal(view, "claim/upload-claim-cost-template");
      assert.equal(viewModel.csrfToken, "test-token");
      assert.equal(viewModel.uploadedFile, undefined);
      assert.equal(viewModel.backHref, "/claim/total-cost");
    });

    it("renders the uploaded file from session", () => {
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {
        claimCostTemplate: {
          costTemplateId: "template-id-123",
          costTemplateFilename: "cost-template.xlsx",
        },
      };

      adaptor.renderForm(requestStub, responseStub);

      const [, viewModel] = responseStub.render.getCall(0).args as unknown as [
        string,
        Record<string, unknown>,
      ];
      assert.deepEqual(viewModel.uploadedFile, {
        costTemplateId: "template-id-123",
        costTemplateFilename: "cost-template.xlsx",
      });
    });
  });

  describe("processForm", () => {
    it("re-renders with errors when no template has been uploaded", () => {
      formValidator.validateTemplateSelection.returns({
        templateError: { text: CLAIM_COST_TEMPLATE_ERROR.FILE_REQUIRED },
      });
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };

      adaptor.processForm(requestStub, responseStub);

      assert.equal(responseStub.render.callCount, 1);
      const [view, viewModel] = responseStub.render.getCall(0)
        .args as unknown as [string, Record<string, unknown>];
      assert.equal(view, "claim/upload-claim-cost-template");
      assert.deepEqual(viewModel.errorSummaries, {
        templateError: { text: CLAIM_COST_TEMPLATE_ERROR.FILE_REQUIRED },
      });
    });

    it("redirects to /claim/upload-evidence when a template has been uploaded", () => {
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      adaptor.processForm(requestStub, responseStub);

      assert.equal(
        responseStub.redirect.getCall(0).args[0],
        "/claim/upload-evidence",
      );
      assert.equal(requestStub.session.lastCompletedStepIndex, 7);
    });

    it("redirects to /claim/check-your-answers when returning from that page", () => {
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      requestStub.session.claim = { returnToCheckYourAnswers: true };

      adaptor.processForm(requestStub, responseStub);

      assert.equal(
        responseStub.redirect.getCall(0).args[0],
        "/claim/check-your-answers",
      );
      assert.equal(requestStub.session.lastCompletedStepIndex, 17);
    });
  });

  describe("processTemplateUpload", () => {
    it("returns a validation error as JSON when the file is invalid", async () => {
      formValidator.validateTemplateUploadFile.returns({
        templateError: {
          text: CLAIM_COST_TEMPLATE_ERROR.INVALID_FILE_TYPE,
        },
      });
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      responseStub.status.returns(responseStub);

      await adaptor.processTemplateUpload(requestStub, responseStub);

      assert.equal(
        responseStub.status.getCall(0).args[0],
        HTTP_UNPROCESSABLE_CONTENT,
      );
      assert.equal(
        (responseStub.json.getCall(0).args[0] as { error: { message: string } })
          .error.message,
        CLAIM_COST_TEMPLATE_ERROR.INVALID_FILE_TYPE,
      );
    });

    it("stores the uploaded template in session and returns 201 on success", async () => {
      uploadEvidenceUseCase.execute.resolves({
        status: "SUCCESS",
        evidenceFileId: "template-id-123",
        evidenceFileName: "cost-template.xlsx",
      });
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      responseStub.status.returns(responseStub);
      requestStub.session.claim = { officeId: "0U651L" };
      requestStub.file = {
        buffer: Buffer.from("test"),
        mimetype:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        originalname: "cost-template.xlsx",
        size: 4,
      } as Express.Multer.File;
      requestStub.session.save = ((callback: (err?: Error) => void): void => {
        callback();
      }) as Request["session"]["save"];

      await adaptor.processTemplateUpload(requestStub, responseStub);

      assert.equal(responseStub.status.getCall(0).args[0], HTTP_CREATED);
      assert.ok(requestStub.session.claim);
      assert.deepEqual(requestStub.session.claim.claimCostTemplate, {
        costTemplateId: "template-id-123",
        costTemplateFilename: "cost-template.xlsx",
        costTemplateFileSize: 4,
      });
    });

    it("uploads the template against the office of the selected claim case", async () => {
      uploadEvidenceUseCase.execute.resolves({ status: "UPLOAD_REJECTED" });
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      responseStub.status.returns(responseStub);
      requestStub.session.claim = { officeId: "0U651L" };
      requestStub.file = {
        buffer: Buffer.from("test"),
        mimetype:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        originalname: "cost-template.xlsx",
        size: 4,
      } as Express.Multer.File;

      await adaptor.processTemplateUpload(requestStub, responseStub);

      assert.equal(
        uploadEvidenceUseCase.execute.getCall(0).args[0].officeId,
        "0U651L",
      );
    });

    it("does not upload and shows the upload error when no claim case office is in session", async () => {
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      responseStub.status.returns(responseStub);
      requestStub.session.claim = {};
      requestStub.file = {
        buffer: Buffer.from("test"),
        mimetype:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        originalname: "cost-template.xlsx",
        size: 4,
      } as Express.Multer.File;

      await adaptor.processTemplateUpload(requestStub, responseStub);

      assert.equal(uploadEvidenceUseCase.execute.callCount, 0);
      assert.equal(
        responseStub.status.getCall(0).args[0],
        HTTP_SERVICE_UNAVAILABLE,
      );
    });

    it("returns a service unavailable error when the upload fails", async () => {
      uploadEvidenceUseCase.execute.resolves({
        status: "UPLOAD_REJECTED",
      });
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      responseStub.status.returns(responseStub);
      requestStub.session.claim = { officeId: "0U651L" };
      requestStub.file = {
        buffer: Buffer.from("test"),
        mimetype:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        originalname: "cost-template.xlsx",
        size: 4,
      } as Express.Multer.File;

      await adaptor.processTemplateUpload(requestStub, responseStub);

      assert.equal(
        responseStub.status.getCall(0).args[0],
        HTTP_SERVICE_UNAVAILABLE,
      );
      assert.equal(
        (responseStub.json.getCall(0).args[0] as { error: { message: string } })
          .error.message,
        copy("pages.error.serviceUnavailable"),
      );
    });

    const buildUploadStubs = (
      uploadMode?: string,
    ): {
      requestStub: StubbedInstance<Request>;
      responseStub: StubbedInstance<Response>;
    } => {
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      responseStub.status.returns(responseStub);
      requestStub.body = uploadMode === undefined ? {} : { uploadMode };
      requestStub.session.claim = { officeId: "0U651L" };
      requestStub.file = {
        buffer: Buffer.from("test"),
        mimetype:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        originalname: "cost-template.xlsx",
        size: 4,
      } as Express.Multer.File;
      return { requestStub, responseStub };
    };

    it("returns a macro error with 422 when the API rejects a macro-enabled spreadsheet", async () => {
      uploadEvidenceUseCase.execute.resolves({
        status: "FILE_REJECTED",
        code: "MACROS_NOT_ALLOWED",
      });
      const { requestStub, responseStub } = buildUploadStubs();

      await buildAdaptor().processTemplateUpload(requestStub, responseStub);

      assert.equal(
        responseStub.status.getCall(0).args[0],
        HTTP_UNPROCESSABLE_CONTENT,
      );
      assert.deepEqual(responseStub.json.getCall(0).args[0], {
        error: {
          message: templateError("MACROS_NOT_ALLOWED", "cost-template.xlsx"),
        },
        file: { filename: "", originalname: "cost-template.xlsx" },
      });
    });

    it("returns an invalid file type error with 422 when the API rejects the file content", async () => {
      uploadEvidenceUseCase.execute.resolves({
        status: "FILE_REJECTED",
        code: "CONTENT_MISMATCH",
      });
      const { requestStub, responseStub } = buildUploadStubs();

      await buildAdaptor().processTemplateUpload(requestStub, responseStub);

      assert.equal(
        responseStub.status.getCall(0).args[0],
        HTTP_UNPROCESSABLE_CONTENT,
      );
      assert.deepEqual(responseStub.json.getCall(0).args[0], {
        error: {
          message: templateError("INVALID_FILE_TYPE", "cost-template.xlsx"),
        },
        file: { filename: "", originalname: "cost-template.xlsx" },
      });
    });

    it("re-renders the page with a macro error and 400 for a no-js upload the API rejects", async () => {
      uploadEvidenceUseCase.execute.resolves({
        status: "FILE_REJECTED",
        code: "MACROS_NOT_ALLOWED",
      });
      const { requestStub, responseStub } = buildUploadStubs("html");

      await buildAdaptor().processTemplateUpload(requestStub, responseStub);

      assert.equal(responseStub.status.getCall(0).args[0], HTTP_BAD_REQUEST);
      const [view, viewModel] = responseStub.render.getCall(0)
        .args as unknown as [string, { errorSummaries: unknown }];
      assert.equal(view, "claim/upload-claim-cost-template");
      assert.deepEqual(viewModel.errorSummaries, {
        templateError: {
          text: templateError("MACROS_NOT_ALLOWED", "cost-template.xlsx"),
        },
      });
    });
  });

  describe("processTemplateUpload validation reporting", () => {
    it("reports a JS validation failure to Sentry with the 422 status", async () => {
      const capturedEvents = initSentryWithCapturedEvents();
      formValidator.validateTemplateUploadFile.returns({
        templateError: {
          text: CLAIM_COST_TEMPLATE_ERROR.INVALID_FILE_TYPE,
        },
      });
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      responseStub.status.returns(responseStub);

      await buildAdaptor().processTemplateUpload(requestStub, responseStub);
      await Sentry.flush();
      await Sentry.close();

      assert.equal(capturedEvents.length, 1);
      assert.deepEqual(capturedEvents[0].tags, {
        status_code: HTTP_UNPROCESSABLE_CONTENT,
        event: "claim_cost_template_upload_validation_failed",
        route: "/claim/upload-claim-cost-template/upload",
        no_js_upload: false,
      });
    });
  });

  describe("processTemplateDelete missing file id reporting", () => {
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

      await buildAdaptor().processTemplateDelete(requestStub, responseStub);
      await Sentry.flush();
      await Sentry.close();

      assert.equal(capturedEvents.length, 1);
      assert.deepEqual(capturedEvents[0].tags, {
        status_code: 400,
        event: "claim_cost_template_delete_missing_file_id",
        route: "/claim/upload-claim-cost-template/delete",
        no_js_upload: false,
      });
    });

    it("reports a no-JS delete without a file id to Sentry with the 400 status", async () => {
      const capturedEvents = initSentryWithCapturedEvents();
      const { requestStub, responseStub } = buildStubs();

      await buildAdaptor().processTemplateDeleteNoJs(requestStub, responseStub);
      await Sentry.flush();
      await Sentry.close();

      assert.equal(capturedEvents.length, 1);
      assert.deepEqual(capturedEvents[0].tags, {
        status_code: 400,
        event: "claim_cost_template_delete_missing_file_id",
        route: "/claim/upload-claim-cost-template/upload",
        no_js_upload: true,
      });
    });
  });

  describe("processTemplateDelete", () => {
    it("returns 400 when no file identifier is provided", async () => {
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.status.returns(responseStub);
      requestStub.body = {};

      await adaptor.processTemplateDelete(requestStub, responseStub);

      assert.equal(responseStub.status.getCall(0).args[0], HTTP_BAD_REQUEST);
    });

    it("clears the session and returns success when the delete succeeds", async () => {
      deleteEvidenceUseCase.execute.resolves({ status: "SUCCESS" });
      const adaptor = buildAdaptor();
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.status.returns(responseStub);
      requestStub.body = { delete: "template-id-123" };
      requestStub.session.claim = {
        claimCostTemplate: {
          costTemplateId: "template-id-123",
          costTemplateFilename: "cost-template.xlsx",
        },
      };

      await adaptor.processTemplateDelete(requestStub, responseStub);

      assert.equal(requestStub.session.claim.claimCostTemplate, undefined);
      assert.equal(responseStub.json.getCall(0).args[0].success, true);
    });
  });
});
