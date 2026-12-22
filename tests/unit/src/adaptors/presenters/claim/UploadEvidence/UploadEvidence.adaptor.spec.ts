import { strict as assert } from "assert";
import { stubInterface, type StubbedInstance } from "ts-sinon";
import type { Request, Response } from "express";
import * as Sentry from "@sentry/node";
import { initSentryWithCapturedEvents } from "#tests/unit/helpers/sentryTestClient.js";
import { UploadEvidenceAdaptor } from "#src/adaptors/presenters/claim/UploadEvidence/UploadEvidence.adaptor.js";
import type { UploadEvidenceUseCase } from "#src/use-cases/claim/UploadEvidence.useCase.js";
import type { DeleteEvidenceUseCase } from "#src/use-cases/claim/DeleteEvidence.useCase.js";
import type { UploadEvidenceValidator } from "#src/adaptors/presenters/claim/UploadEvidence/UploadEvidence.validator.js";
import { copy, copyGroup } from "#tests/unit/helpers/copy.js";
import {
  HTTP_BAD_REQUEST,
  HTTP_CREATED,
  HTTP_INTERNAL_SERVER_ERROR,
  HTTP_SERVICE_UNAVAILABLE,
  HTTP_UNPROCESSABLE_CONTENT,
} from "#src/infrastructure/locales/constants.js";

const CLAIM_EVIDENCE_ERROR = copyGroup("forms.claimEvidence.errors");

describe("UploadEvidence adaptor", () => {
  let uploadEvidenceUseCase: StubbedInstance<UploadEvidenceUseCase>;
  let deleteEvidenceUseCase: StubbedInstance<DeleteEvidenceUseCase>;
  let uploadEvidenceValidator: StubbedInstance<UploadEvidenceValidator>;

  beforeEach(() => {
    uploadEvidenceUseCase = stubInterface<UploadEvidenceUseCase>();
    deleteEvidenceUseCase = stubInterface<DeleteEvidenceUseCase>();
    uploadEvidenceValidator = stubInterface<UploadEvidenceValidator>();
    uploadEvidenceValidator.validateEvidenceSelection.returns({});
    uploadEvidenceValidator.validateEvidenceUploadFile.returns({});
  });

  describe("renderForm", () => {
    it("renders the evidence view", () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };

      adaptor.renderForm(requestStub, responseStub);

      assert.equal(responseStub.render.callCount, 1);
      const renderArgs = responseStub.render.getCall(0).args;
      assert.equal(renderArgs[0], "claim/upload-evidence");
      const viewModel = renderArgs[1] as unknown as Record<string, unknown>;
      assert.equal(viewModel.csrfToken, "test-token");
      assert.deepEqual(viewModel.uploadedFiles, []);
    });

    it("flags the view as final bill when the claim is a final bill", () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session = {
        claim: { type: "FINAL_BILL" },
      } as Request["session"];

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, unknown>;
      assert.equal(viewModel.isFinalBill, true);
    });

    it("does not flag the view as final bill when the claim is a payment on account", () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );
      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session = {
        claim: { type: "PAYMENT_ON_ACCOUNT" },
      } as Request["session"];

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, unknown>;
      assert.equal(viewModel.isFinalBill, false);
    });

    it("renders evidence file name from session after refresh", () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {
        evidenceFiles: [
          {
            id: "file-id-123",
            fileName: "test-evidence.pdf",
          },
        ],
      };

      adaptor.renderForm(requestStub, responseStub);

      const renderArgs = responseStub.render.getCall(0).args;
      const viewModel = renderArgs[1] as unknown as Record<string, unknown>;
      assert.deepEqual(viewModel.uploadedFiles, [
        {
          message: { text: "test-evidence.pdf" },
          fileName: "file-id-123",
          originalFileName: "test-evidence.pdf",
          deleteButton: { text: "Delete" },
        },
      ]);
    });

    it("sets returnToCheckYourAnswers flag when from=check-your-answers query param is present", () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.query = { from: "check-your-answers" };
      requestStub.session.claim = {};

      adaptor.renderForm(requestStub, responseStub);

      assert.ok(requestStub.session.claim);
      assert.equal(requestStub.session.claim.returnToCheckYourAnswers, true);
    });

    it("sets the back link to check-your-answers when returnToCheckYourAnswers is set", () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = { returnToCheckYourAnswers: true };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, unknown>;
      assert.equal(viewModel.backHref, "/claim/check-your-answers");
    });

    it("sets the back link to the total cost page when not returning to check-your-answers", () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, unknown>;
      assert.equal(viewModel.backHref, "/claim/total-cost");
    });

    it("sets the back link to the claim cost template page for final bill claims", () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = { type: "FINAL_BILL" };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, unknown>;
      assert.equal(viewModel.backHref, "/claim/upload-claim-cost-template");
    });
  });

  describe("processForm", () => {
    it("re-renders evidence page with error summary when no evidence file is in session", () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "csrf-token" };

      uploadEvidenceValidator.validateEvidenceSelection.returns({
        evidenceError: {
          text: "Minimum of one evidence file required",
        },
      });

      adaptor.processForm(requestStub, responseStub);

      assert.equal(
        uploadEvidenceValidator.validateEvidenceSelection.calledWith(undefined),
        true,
      );
      assert.equal(responseStub.render.callCount, 1);
      const [view, viewModel] = responseStub.render.getCall(0).args;
      assert.equal(view, "claim/upload-evidence");
      assert.deepEqual(viewModel, {
        csrfToken: "csrf-token",
        errorSummaries: {
          evidenceError: {
            text: "Minimum of one evidence file required",
          },
        },
        isFinalBill: false,
        uploadedFiles: [],
      });
      assert.equal(responseStub.redirect.callCount, 0);
    });

    it("redirects to /claim/check-your-answers when at least one evidence file is in session", () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      requestStub.session.claim = {
        evidenceFiles: [{ id: "file-id-123", fileName: "test-evidence.pdf" }],
      };

      adaptor.processForm(requestStub, responseStub);

      assert.equal(
        uploadEvidenceValidator.validateEvidenceSelection.callCount,
        1,
      );
      assert.equal(responseStub.redirect.callCount, 1);
      const [redirectUrl] = responseStub.redirect.getCall(0).args;
      assert.equal(redirectUrl, "/claim/check-your-answers");
      assert.equal(requestStub.session.lastCompletedStepIndex, 17);
      assert.equal(responseStub.render.callCount, 0);
    });

    it("redirects to /claim/number-of-counsel when the claim type is a final bill", () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      requestStub.session.claim = {
        type: "FINAL_BILL",
        evidenceFiles: [{ id: "file-id-123", fileName: "test-evidence.pdf" }],
      };

      adaptor.processForm(requestStub, responseStub);

      assert.equal(responseStub.redirect.callCount, 1);
      const [redirectUrl] = responseStub.redirect.getCall(0).args;
      assert.equal(redirectUrl, "/claim/number-of-counsel");
      assert.equal(requestStub.session.lastCompletedStepIndex, 8);
      assert.equal(responseStub.render.callCount, 0);
    });
  });

  describe("processEvidenceUpload", () => {
    const evidenceFileId = "file-id-123";
    const evidenceFileName = "test-evidence.pdf";

    const setupFileRequest = (): StubbedInstance<Request> => {
      const requestStub = stubInterface<Request>();
      requestStub.file = {
        buffer: Buffer.from("evidence-content"),
        mimetype: "application/pdf",
        originalname: evidenceFileName,
        size: 16,
      } as Express.Multer.File;
      requestStub.body = {};
      requestStub.session.save = ((callback: (err?: Error) => void): void => {
        callback();
      }) as Request["session"]["save"];
      requestStub.session.reload = ((callback: (err?: Error) => void): void => {
        callback();
      }) as Request["session"]["reload"];
      return requestStub;
    };

    it("reports a JS validation failure to Sentry with the 422 status", async () => {
      const capturedEvents = initSentryWithCapturedEvents();
      uploadEvidenceValidator.validateEvidenceUploadFile.returns({
        evidenceError: { text: "invalid" },
      });
      const responseStub = stubInterface<Response>();
      responseStub.locals = { csrfToken: "test-token" };
      responseStub.status.returns(responseStub);

      await new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      ).processEvidenceUpload(setupFileRequest(), responseStub);
      await Sentry.flush();
      await Sentry.close();

      assert.equal(capturedEvents.length, 1);
      assert.deepEqual(capturedEvents[0].tags, {
        status_code: 422,
        event: "claim_evidence_upload_validation_failed",
        route: "/claim/upload-evidence/upload",
        no_js_upload: false,
      });
      assert.ok(!JSON.stringify(capturedEvents).includes(evidenceFileName));
    });

    it("redirects for no-js uploads and appends uploaded evidence metadata to claim session", async () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );
      const requestStub = setupFileRequest();
      requestStub.body.uploadMode = "html";
      requestStub.session.claim = {
        officeId: "0U651L",
        evidenceFiles: [
          {
            id: "existing-id",
            fileName: "existing-file.pdf",
          },
        ],
      };

      const responseStub = stubInterface<Response>();
      uploadEvidenceUseCase.execute.resolves({
        status: "SUCCESS",
        evidenceFileId,
        evidenceFileName,
      });

      await adaptor.processEvidenceUpload(requestStub, responseStub);

      assert.deepEqual(requestStub.session.claim.evidenceFiles, [
        {
          id: "existing-id",
          fileName: "existing-file.pdf",
        },
        {
          id: evidenceFileId,
          fileName: evidenceFileName,
          fileSize: 16,
        },
      ]);
      assert.equal(responseStub.redirect.callCount, 1);
      const [redirectUrl] = responseStub.redirect.getCall(0).args;
      assert.equal(redirectUrl, "/claim/upload-evidence");
      assert.equal(responseStub.json.callCount, 0);
    });

    it("returns 201 JSON for js uploads and appends uploaded evidence metadata to claim session", async () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );
      const requestStub = setupFileRequest();
      requestStub.session.claim = { officeId: "0U651L" };

      const responseStub = stubInterface<Response>();
      responseStub.status.returns(responseStub);

      uploadEvidenceUseCase.execute.resolves({
        status: "SUCCESS",
        evidenceFileId,
        evidenceFileName,
      });

      await adaptor.processEvidenceUpload(requestStub, responseStub);

      assert.deepEqual(requestStub.session.claim.evidenceFiles, [
        {
          id: evidenceFileId,
          fileName: evidenceFileName,
          fileSize: 16,
        },
      ]);
      assert.equal(responseStub.status.calledWith(HTTP_CREATED), true);
      assert.equal(responseStub.json.callCount, 1);
      assert.deepEqual(responseStub.json.getCall(0).args[0], {
        success: {
          messageText: copy("common.fileUpload.uploaded", {
            filename: evidenceFileName,
          }),
          messageHtml: copy("common.fileUpload.uploaded", {
            filename: evidenceFileName,
          }),
        },
        file: {
          filename: evidenceFileId,
          originalname: evidenceFileName,
        },
      });
    });

    it("HTML-escapes the file name in the JSON messageHtml for js uploads", async () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );
      const requestStub = setupFileRequest();
      requestStub.session.claim = { officeId: "0U651L" };
      requestStub.file!.originalname = "<img src=x onerror=alert(1)>.pdf";
      const responseStub = stubInterface<Response>();
      responseStub.status.returns(responseStub);
      uploadEvidenceUseCase.execute.resolves({
        status: "SUCCESS",
        evidenceFileId,
        evidenceFileName,
      });

      await adaptor.processEvidenceUpload(requestStub, responseStub);

      const [body] = responseStub.json.getCall(0).args as [
        { success: { messageHtml: string } },
      ];
      assert.equal(
        body.success.messageHtml,
        "&lt;img src=x onerror=alert(1)&gt;.pdf uploaded",
      );
    });

    it("uploads the evidence against the office of the selected claim case", async () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );
      const requestStub = setupFileRequest();
      requestStub.session.claim = { officeId: "0U651L" };
      const responseStub = stubInterface<Response>();
      responseStub.status.returns(responseStub);
      uploadEvidenceUseCase.execute.resolves({ status: "UPLOAD_REJECTED" });

      await adaptor.processEvidenceUpload(requestStub, responseStub);

      assert.equal(
        uploadEvidenceUseCase.execute.getCall(0).args[0].officeId,
        "0U651L",
      );
    });

    it("does not upload and shows the upload error when no claim case office is in session", async () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );
      const requestStub = setupFileRequest();
      requestStub.body = { uploadMode: "html" };
      requestStub.session.claim = {};
      const responseStub = stubInterface<Response>();
      responseStub.status.returns(responseStub);

      await adaptor.processEvidenceUpload(requestStub, responseStub);

      assert.equal(uploadEvidenceUseCase.execute.callCount, 0);
      assert.equal(
        responseStub.status.calledWith(HTTP_SERVICE_UNAVAILABLE),
        true,
      );
    });

    it("re-renders the evidence page for no-js uploads with validation errors", async () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );
      const requestStub = setupFileRequest();
      requestStub.body.uploadMode = "html";
      const responseStub = stubInterface<Response>();
      responseStub.status.returns(responseStub);
      responseStub.locals = { csrfToken: "csrf-token" };

      uploadEvidenceValidator.validateEvidenceUploadFile.returns({
        evidenceError: { text: CLAIM_EVIDENCE_ERROR.FILE_TOO_LARGE },
      });

      await adaptor.processEvidenceUpload(requestStub, responseStub);

      assert.equal(responseStub.status.calledWith(HTTP_BAD_REQUEST), true);
      assert.equal(responseStub.render.callCount, 1);
      const [view, viewModel] = responseStub.render.getCall(0).args;
      assert.equal(view, "claim/upload-evidence");
      assert.deepEqual(viewModel, {
        csrfToken: "csrf-token",
        errorSummaries: {
          evidenceError: { text: CLAIM_EVIDENCE_ERROR.FILE_TOO_LARGE },
        },
        isFinalBill: false,
        uploadedFiles: [],
      });
    });

    it("returns json error for js upload validation failures", async () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );
      const requestStub = setupFileRequest();
      const responseStub = stubInterface<Response>();
      responseStub.status.returns(responseStub);

      uploadEvidenceValidator.validateEvidenceUploadFile.returns({
        evidenceError: { text: CLAIM_EVIDENCE_ERROR.FILE_IS_EMPTY },
      });

      await adaptor.processEvidenceUpload(requestStub, responseStub);

      assert.equal(
        responseStub.status.calledWith(HTTP_UNPROCESSABLE_CONTENT),
        true,
      );
      assert.equal(responseStub.json.callCount, 1);
      assert.deepEqual(responseStub.json.getCall(0).args[0], {
        error: { message: CLAIM_EVIDENCE_ERROR.FILE_IS_EMPTY },
        file: {
          filename: "",
          originalname: evidenceFileName,
        },
      });
    });

    it("re-renders no-js upload errors when upstream upload fails", async () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );
      const requestStub = setupFileRequest();
      requestStub.body.uploadMode = "html";
      requestStub.session.claim = { officeId: "0U651L" };
      const responseStub = stubInterface<Response>();
      responseStub.status.returns(responseStub);
      responseStub.locals = { csrfToken: "csrf-token" };

      uploadEvidenceUseCase.execute.resolves({
        status: "FILE_SCAN_FOUND_VIRUS",
      });

      await adaptor.processEvidenceUpload(requestStub, responseStub);

      assert.equal(
        responseStub.status.calledWith(HTTP_SERVICE_UNAVAILABLE),
        true,
      );
      assert.equal(responseStub.render.callCount, 1);
      const [view, viewModel] = responseStub.render.getCall(0).args;
      assert.equal(view, "claim/upload-evidence");
      assert.deepEqual(viewModel, {
        csrfToken: "csrf-token",
        errorSummaries: {
          evidenceError: {
            text: copy("forms.claimEvidence.errors.FILE_SCAN_FOUND_VIRUS", {
              filename: "test-evidence.pdf",
            }),
          },
        },
        isFinalBill: false,
        uploadedFiles: [],
      });
    });

    it("returns the service unavailable message when the upload does not complete", async () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );
      const requestStub = setupFileRequest();
      requestStub.session.claim = { officeId: "0U651L" };
      const responseStub = stubInterface<Response>();
      responseStub.status.returns(responseStub);

      uploadEvidenceUseCase.execute.resolves({ status: "UPLOAD_REJECTED" });

      await adaptor.processEvidenceUpload(requestStub, responseStub);

      assert.equal(
        responseStub.status.calledWith(HTTP_SERVICE_UNAVAILABLE),
        true,
      );
      assert.equal(
        (responseStub.json.getCall(0).args[0] as { error: { message: string } })
          .error.message,
        copy("pages.error.serviceUnavailable"),
      );
    });

    it("returns an invalid file type error with 422 when the API rejects the file content", async () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );
      const requestStub = setupFileRequest();
      requestStub.session.claim = { officeId: "0U651L" };
      const responseStub = stubInterface<Response>();
      responseStub.status.returns(responseStub);

      uploadEvidenceUseCase.execute.resolves({
        status: "FILE_REJECTED",
        code: "CONTENT_MISMATCH",
      });

      await adaptor.processEvidenceUpload(requestStub, responseStub);

      assert.equal(
        responseStub.status.calledWith(HTTP_UNPROCESSABLE_CONTENT),
        true,
      );
      assert.deepEqual(responseStub.json.getCall(0).args[0], {
        error: {
          message: "test-evidence.pdf must be a JPG, PNG, BMP or PDF",
        },
        file: { filename: "", originalname: "test-evidence.pdf" },
      });
    });

    it("deletes evidence in no-js flow when delete input is posted via upload form", async () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );
      const requestStub = setupFileRequest();
      requestStub.body = { uploadMode: "html", delete: "file-id-123" };
      requestStub.session.claim = {
        evidenceFiles: [
          { id: "file-id-123", fileName: "to-delete.pdf" },
          { id: "file-id-456", fileName: "keep.pdf" },
        ],
      };
      const responseStub = stubInterface<Response>();

      deleteEvidenceUseCase.execute.resolves({ status: "SUCCESS" });

      await adaptor.processEvidenceUpload(requestStub, responseStub);

      assert.equal(uploadEvidenceUseCase.execute.callCount, 0);
      assert.deepEqual(requestStub.session.claim.evidenceFiles, [
        { id: "file-id-456", fileName: "keep.pdf" },
      ]);
      assert.equal(responseStub.redirect.callCount, 1);
      assert.equal(
        responseStub.redirect.getCall(0).args[0],
        "/claim/upload-evidence",
      );
    });

    it("does not lose files when uploads for the same session overlap", async () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );

      // Shared persisted state that reload reads and save writes, mirroring the session store.
      let storedEvidenceFiles: Array<{
        id: string;
        fileName: string;
        fileSize?: number;
      }> = [];

      const buildConcurrentRequest = (
        fileName: string,
      ): StubbedInstance<Request> => {
        const requestStub = stubInterface<Request>();
        requestStub.sessionID = "shared-session";
        requestStub.body = {};
        requestStub.file = {
          buffer: Buffer.from("evidence-content"),
          mimetype: "application/pdf",
          originalname: fileName,
          size: 16,
        } as Express.Multer.File;
        requestStub.session.claim = { officeId: "0U651L", evidenceFiles: [] };
        requestStub.session.reload = ((
          callback: (err?: Error) => void,
        ): void => {
          requestStub.session.claim = {
            officeId: "0U651L",
            evidenceFiles: storedEvidenceFiles.map((file) => ({ ...file })),
          };
          callback();
        }) as Request["session"]["reload"];
        requestStub.session.save = ((callback: (err?: Error) => void): void => {
          storedEvidenceFiles = (
            requestStub.session.claim?.evidenceFiles ?? []
          ).map((file) => ({ ...file }));
          callback();
        }) as Request["session"]["save"];
        return requestStub;
      };

      uploadEvidenceUseCase.execute.callsFake((input) =>
        Promise.resolve({
          status: "SUCCESS" as const,
          evidenceFileId: `id-${input.originalname}`,
          evidenceFileName: input.originalname,
        }),
      );

      const responseA = stubInterface<Response>();
      responseA.status.returns(responseA);
      const responseB = stubInterface<Response>();
      responseB.status.returns(responseB);

      await Promise.all([
        adaptor.processEvidenceUpload(
          buildConcurrentRequest("file-a.pdf"),
          responseA,
        ),
        adaptor.processEvidenceUpload(
          buildConcurrentRequest("file-b.pdf"),
          responseB,
        ),
      ]);

      assert.deepEqual(
        storedEvidenceFiles
          .map((file) => file.id)
          .sort((a, b) => a.localeCompare(b)),
        ["id-file-a.pdf", "id-file-b.pdf"],
      );
    });
  });

  describe("processEvidenceDelete missing file id reporting", () => {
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

      await new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      ).processEvidenceDelete(requestStub, responseStub);
      await Sentry.flush();
      await Sentry.close();

      assert.equal(capturedEvents.length, 1);
      assert.deepEqual(capturedEvents[0].tags, {
        status_code: 400,
        event: "claim_evidence_delete_missing_file_id",
        route: "/claim/upload-evidence/delete",
        no_js_upload: false,
      });
    });

    it("reports a no-JS delete without a file id to Sentry with the 400 status", async () => {
      const capturedEvents = initSentryWithCapturedEvents();
      const { requestStub, responseStub } = buildStubs();

      await new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      ).processEvidenceDeleteNoJs(requestStub, responseStub);
      await Sentry.flush();
      await Sentry.close();

      assert.equal(capturedEvents.length, 1);
      assert.deepEqual(capturedEvents[0].tags, {
        status_code: 400,
        event: "claim_evidence_delete_missing_file_id",
        route: "/claim/upload-evidence/upload",
        no_js_upload: true,
      });
    });
  });

  describe("processEvidenceDelete", () => {
    it("returns 200 and removes file from session when delete succeeds", async () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );
      const requestStub = stubInterface<Request>();
      requestStub.body = { delete: "file-id-123" };
      requestStub.session.claim = {
        evidenceFiles: [
          { id: "file-id-123", fileName: "delete.pdf" },
          { id: "file-id-456", fileName: "keep.pdf" },
        ],
      };
      const responseStub = stubInterface<Response>();
      responseStub.status.returns(responseStub);

      deleteEvidenceUseCase.execute.resolves({ status: "SUCCESS" });

      await adaptor.processEvidenceDelete(requestStub, responseStub);

      assert.equal(responseStub.status.calledWith(200), true);
      assert.equal(responseStub.json.calledWith({ success: true }), true);
      assert.deepEqual(requestStub.session.claim.evidenceFiles, [
        { id: "file-id-456", fileName: "keep.pdf" },
      ]);
    });

    it("returns bad request when evidence file id is missing", async () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );
      const requestStub = stubInterface<Request>();
      requestStub.body = {};
      const responseStub = stubInterface<Response>();
      responseStub.status.returns(responseStub);

      await adaptor.processEvidenceDelete(requestStub, responseStub);

      assert.equal(responseStub.status.calledWith(HTTP_BAD_REQUEST), true);
      assert.equal(responseStub.json.callCount, 1);
    });

    it("returns internal server error when delete fails", async () => {
      const adaptor = new UploadEvidenceAdaptor(
        uploadEvidenceValidator,
        uploadEvidenceUseCase,
        deleteEvidenceUseCase,
      );
      const requestStub = stubInterface<Request>();
      requestStub.body = { delete: "file-id-123" };
      const responseStub = stubInterface<Response>();
      responseStub.status.returns(responseStub);

      deleteEvidenceUseCase.execute.resolves({
        status: "DELETE_REJECTED",
      });

      await adaptor.processEvidenceDelete(requestStub, responseStub);

      assert.equal(
        responseStub.status.calledWith(HTTP_INTERNAL_SERVER_ERROR),
        true,
      );
      assert.equal(responseStub.json.callCount, 1);
    });
  });
});
