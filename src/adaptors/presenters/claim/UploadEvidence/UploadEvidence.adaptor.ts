/* eslint-disable max-lines -- This adaptor handles upload, delete and view for both JS and no-JS flows. */
import type { Request, Response } from "express";
import {
  CLAIM_TYPE_VALUE,
  EMPTY_ARR_LENGTH,
  HTTP_BAD_REQUEST,
  HTTP_CREATED,
  HTTP_INTERNAL_SERVER_ERROR,
  HTTP_SERVICE_UNAVAILABLE,
  HTTP_UNPROCESSABLE_CONTENT,
} from "#src/infrastructure/locales/constants.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import type { UploadEvidenceUseCase } from "#src/use-cases/claim/UploadEvidence.useCase.js";
import type { DeleteEvidenceUseCase } from "#src/use-cases/claim/DeleteEvidence.useCase.js";
import type { UploadEvidenceResponse } from "#src/adaptors/source/inquests-api/claim/UploadEvidence/models/UploadEvidence.types.js";
import type { UploadEvidenceValidator } from "./UploadEvidence.validator.js";
import { ClaimNavigationHelper } from "#src/adaptors/presenters/claim/ClaimNavigation.helper.js";
import { logger } from "#src/infrastructure/logging/logger.js";
import { reportClientError } from "#src/infrastructure/logging/reportClientError.js";
import {
  runExclusivePerSession,
  saveSession,
  reloadSession,
} from "#src/infrastructure/express/session/sessionConcurrency.js";
import {
  buildJsonUploadErrorResponse,
  isNonEmptyString,
  extractFileId,
  isHtmlUploadMode,
  resolveUploadFailureMessage,
} from "#src/adaptors/presenters/claim/common/fileUploadPresenter.utils.js";
import { completeStepAndRedirect } from "../../utils/journeyStepHelper.js";
import { escapeHtml } from "#src/utils/html.js";
import { JOURNEY_TYPES } from "#src/infrastructure/config/journeySequences.js";
import { HTTP_OK } from "#tests/playwright/constants/httpStatus.js";

export class UploadEvidenceAdaptor {
  formValidator: UploadEvidenceValidator;
  uploadEvidenceUseCase: UploadEvidenceUseCase;
  deleteEvidenceUseCase: DeleteEvidenceUseCase;
  navigationHelper: ClaimNavigationHelper;

  constructor(
    formValidator: UploadEvidenceValidator,
    uploadEvidenceUseCase: UploadEvidenceUseCase,
    deleteEvidenceUseCase: DeleteEvidenceUseCase,
    navigationHelper: ClaimNavigationHelper = new ClaimNavigationHelper(),
  ) {
    this.formValidator = formValidator;
    this.uploadEvidenceUseCase = uploadEvidenceUseCase;
    this.deleteEvidenceUseCase = deleteEvidenceUseCase;
    this.navigationHelper = navigationHelper;
  }

  renderForm(req: Request, res: Response): void {
    const {
      locals: { csrfToken },
    } = res;

    this.navigationHelper.captureCheckYourAnswersEntry(req);

    res.render("claim/upload-evidence", {
      csrfToken,
      isFinalBill: this.#isFinalBill(req),
      uploadedFiles: this.#buildUploadedFiles(req),
      backHref: this.#buildBackHref(req),
    });
  }

  #isFinalBill(req: Request): boolean {
    return req.session.claim?.type === CLAIM_TYPE_VALUE.FINAL_BILL;
  }

  #buildBackHref(req: Request): string {
    if (req.session.claim?.returnToCheckYourAnswers === true) {
      return "/claim/check-your-answers";
    } else if (req.session.claim?.type === CLAIM_TYPE_VALUE.FINAL_BILL) {
      return "/claim/upload-claim-cost-template";
    } else {
      return "/claim/total-cost";
    }
  }

  processForm(req: Request, res: Response): void {
    const errors = this.formValidator.validateEvidenceSelection(
      req.session.claim?.evidenceFiles,
    );

    if (Object.keys(errors).length > EMPTY_ARR_LENGTH) {
      res.render("claim/upload-evidence", {
        csrfToken: res.locals.csrfToken,
        errorSummaries: errors,
        isFinalBill: this.#isFinalBill(req),
        uploadedFiles: this.#buildUploadedFiles(req),
      });
    } else if (req.session.claim?.type === CLAIM_TYPE_VALUE.FINAL_BILL) {
      completeStepAndRedirect(
        req,
        res,
        "/claim/number-of-counsel",
        JOURNEY_TYPES.CLAIM,
      );
    } else {
      completeStepAndRedirect(
        req,
        res,
        "/claim/check-your-answers",
        JOURNEY_TYPES.CLAIM,
      );
    }
  }

  async processEvidenceUpload(req: Request, res: Response): Promise<void> {
    const { uploadMode } = req.body as { uploadMode?: string | string[] };
    const body = req.body as {
      delete?: string | string[];
      fileName?: string | string[];
      filename?: string | string[];
    };

    if (isHtmlUploadMode(uploadMode) && extractFileId(body) !== undefined) {
      await this.processEvidenceDeleteNoJs(req, res);
      return;
    }

    const { file } = req;
    const isNoJs = isHtmlUploadMode(uploadMode);

    const errors = this.formValidator.validateEvidenceUploadFile(file);
    if (Object.keys(errors).length > EMPTY_ARR_LENGTH) {
      logger.logWarn({
        functionName: "uploadEvidenceAdaptor_processEvidenceUpload",
        message: "Evidence upload validation failed",
        request: req,
        extraContext: {
          event: "claim_evidence_upload_validation_failed",
          no_js_upload: isNoJs,
          errors,
        },
      });
      this.#handleValidationFailure(req, res, errors, isNoJs);
    } else {
      const officeId = req.session.claim?.officeId;
      if (officeId === undefined || officeId === "") {
        logger.logWarn({
          functionName: "uploadEvidenceAdaptor_processEvidenceUpload",
          message: "Evidence upload blocked: no claim case office in session",
          request: req,
          extraContext: {
            event: "claim_evidence_upload_missing_office",
            no_js_upload: isNoJs,
          },
        });
        this.#handleUploadFailure({
          req,
          res,
          result: { status: "UPLOAD_REJECTED" },
          isNoJsUpload: isNoJs,
        });
        return;
      }

      const result = await this.uploadEvidenceUseCase.execute({
        buffer: file!.buffer,
        mimetype: file!.mimetype,
        originalname: file!.originalname,
        officeId,
        accessToken: req.session.accessToken,
      });

      if (result.status === "SUCCESS") {
        await this.#handleUploadSuccess({
          req,
          res,
          data: {
            evidenceFileId: result.evidenceFileId,
            evidenceFileName: result.evidenceFileName,
          },
          file: file!,
          isNoJsUpload: isNoJs,
        });
      } else {
        logger.logWarn({
          functionName: "uploadEvidenceAdaptor_processEvidenceUpload",
          message: "Evidence upload did not complete successfully",
          request: req,
          extraContext: {
            event: "claim_evidence_upload_failed",
            no_js_upload: isNoJs,
          },
        });
        this.#handleUploadFailure({ req, res, result, isNoJsUpload: isNoJs });
      }
    }
  }

  async processEvidenceDelete(req: Request, res: Response): Promise<void> {
    const evidenceFileId = extractFileId(req.body as Record<string, unknown>);
    if (typeof evidenceFileId !== "string" || evidenceFileId === "") {
      logger.logWarn({
        functionName: "uploadEvidenceAdaptor_processEvidenceDelete",
        message: "Evidence delete request missing file identifier",
        request: req,
        extraContext: {
          event: "claim_evidence_delete_failed",
        },
      });
      reportClientError({
        message: "Evidence delete request missing file identifier",
        statusCode: HTTP_BAD_REQUEST,
        event: "claim_evidence_delete_missing_file_id",
        route: "/claim/upload-evidence/delete",
        tags: { no_js_upload: false },
      });
      res.status(HTTP_BAD_REQUEST).json({
        error: { message: t("forms.claimEvidence.errors.NO_FILE_CHOSEN") },
      });
      return;
    }

    const result = await this.deleteEvidenceUseCase.execute({
      evidenceFileId,
      accessToken: req.session.accessToken,
    });

    if (result.status !== "SUCCESS") {
      logger.logWarn({
        functionName: "uploadEvidenceAdaptor_processEvidenceDelete",
        message: "Evidence delete failed",
        request: req,
        extraContext: {
          event: "claim_evidence_delete_failed",
        },
      });
      res.status(HTTP_INTERNAL_SERVER_ERROR).json({
        error: { message: t("pages.error.serviceUnavailable") },
      });
      return;
    }

    this.#removeEvidenceFileFromSession(req, evidenceFileId);
    this.#logDeleteSuccess(req, evidenceFileId);
    res.status(HTTP_OK).json({ success: true });
  }

  async processEvidenceDeleteNoJs(req: Request, res: Response): Promise<void> {
    const evidenceFileId = extractFileId(req.body as Record<string, unknown>);
    if (typeof evidenceFileId !== "string" || evidenceFileId === "") {
      logger.logWarn({
        functionName: "uploadEvidenceAdaptor_processEvidenceDeleteNoJs",
        message: "No-js evidence delete request missing file identifier",
        request: req,
        extraContext: {
          event: "claim_evidence_delete_failed",
          no_js_upload: true,
        },
      });
      reportClientError({
        message: "No-js evidence delete request missing file identifier",
        statusCode: HTTP_BAD_REQUEST,
        event: "claim_evidence_delete_missing_file_id",
        route: "/claim/upload-evidence/upload",
        tags: { no_js_upload: true },
      });
      this.#renderNoJsError(
        req,
        res,
        t("forms.claimEvidence.errors.NO_FILE_CHOSEN"),
        HTTP_BAD_REQUEST,
      );
      return;
    }

    const result = await this.deleteEvidenceUseCase.execute({
      evidenceFileId,
      accessToken: req.session.accessToken,
    });

    if (result.status !== "SUCCESS") {
      logger.logWarn({
        functionName: "uploadEvidenceAdaptor_processEvidenceDeleteNoJs",
        message: "No-js evidence delete failed",
        request: req,
        extraContext: {
          event: "claim_evidence_delete_failed",
          no_js_upload: true,
        },
      });
      this.#renderNoJsError(
        req,
        res,
        t("pages.error.serviceUnavailable"),
        HTTP_SERVICE_UNAVAILABLE,
      );
      return;
    }

    this.#removeEvidenceFileFromSession(req, evidenceFileId);
    this.#logDeleteSuccess(req, evidenceFileId);
    res.redirect("/claim/upload-evidence");
  }

  #logDeleteSuccess(req: Request, evidenceFileId: string): void {
    logger.logInfo({
      functionName: "uploadEvidenceAdaptor_processEvidenceDelete",
      message: "Evidence deleted successfully",
      request: req,
      extraContext: {
        event: "evidence_deleted",
        evidence_id: evidenceFileId,
      },
    });
  }

  #buildUploadedFiles(req: Request): Array<{
    message: { text: string };
    fileName: string;
    originalFileName: string;
    deleteButton: { text: string };
  }> {
    const uploadedFiles = req.session.claim?.evidenceFiles;

    if (
      Array.isArray(uploadedFiles) &&
      uploadedFiles.length > EMPTY_ARR_LENGTH
    ) {
      return uploadedFiles.map((file) => ({
        message: { text: file.fileName },
        fileName: file.id,
        originalFileName: file.fileName,
        deleteButton: { text: t("common.delete") },
      }));
    } else {
      return [];
    }
  }

  #renderNoJsError(
    req: Request,
    res: Response,
    errorText: string,
    statusCode: number,
  ): void {
    res.status(statusCode).render("claim/upload-evidence", {
      csrfToken: res.locals.csrfToken,
      errorSummaries: {
        evidenceError: { text: errorText },
      },
      isFinalBill: this.#isFinalBill(req),
      uploadedFiles: this.#buildUploadedFiles(req),
    });
  }

  #renderJsonUploadError(
    res: Response,
    message: string,
    originalname: string | undefined,
    statusCode: number,
  ): void {
    res
      .status(statusCode)
      .json(buildJsonUploadErrorResponse(message, originalname));
  }

  #handleValidationFailure(
    req: Request,
    res: Response,
    errors: { evidenceError?: { text: string } },
    isNoJsUpload: boolean,
  ): void {
    const message =
      errors.evidenceError?.text ??
      t("forms.claimEvidence.errors.NO_FILE_CHOSEN");

    reportClientError({
      message: "Evidence upload validation failed",
      statusCode: isNoJsUpload ? HTTP_BAD_REQUEST : HTTP_UNPROCESSABLE_CONTENT,
      event: "claim_evidence_upload_validation_failed",
      route: "/claim/upload-evidence/upload",
      tags: { no_js_upload: isNoJsUpload },
    });

    if (isNoJsUpload) {
      this.#renderNoJsError(req, res, message, HTTP_BAD_REQUEST);
    } else {
      this.#renderJsonUploadError(
        res,
        message,
        req.file?.originalname,
        HTTP_UNPROCESSABLE_CONTENT,
      );
    }
  }

  #handleUploadFailure(options: {
    req: Request;
    res: Response;
    result: UploadEvidenceResponse;
    isNoJsUpload: boolean;
  }): void {
    const { req, res, result, isNoJsUpload } = options;
    const { message, jsStatusCode, noJsStatusCode } =
      this.#resolveUploadFailure(req, result);

    if (isNoJsUpload) {
      this.#renderNoJsError(req, res, message, noJsStatusCode);
    } else {
      this.#renderJsonUploadError(
        res,
        message,
        req.file?.originalname,
        jsStatusCode,
      );
    }
  }

  #resolveUploadFailure(
    req: Request,
    result: UploadEvidenceResponse,
  ): { message: string; jsStatusCode: number; noJsStatusCode: number } {
    if (result.status === "FILE_REJECTED") {
      return {
        message: t("forms.claimEvidence.errors.INVALID_FILE_TYPE", {
          filename: req.file!.originalname,
        }),
        jsStatusCode: HTTP_UNPROCESSABLE_CONTENT,
        noJsStatusCode: HTTP_BAD_REQUEST,
      };
    } else {
      return {
        message: resolveUploadFailureMessage(
          result,
          t("forms.claimEvidence.errors.FILE_SCAN_FOUND_VIRUS", {
            filename: req.file!.originalname,
          }),
          t("pages.error.serviceUnavailable"),
        ),
        jsStatusCode: HTTP_SERVICE_UNAVAILABLE,
        noJsStatusCode: HTTP_SERVICE_UNAVAILABLE,
      };
    }
  }

  async #handleUploadSuccess(options: {
    req: Request;
    res: Response;
    data: { evidenceFileId: string; evidenceFileName: string };
    file: Express.Multer.File;
    isNoJsUpload: boolean;
  }): Promise<void> {
    const { req, res, data, file, isNoJsUpload } = options;

    await this.#appendUploadedFileToSession(req, {
      evidenceFileId: data.evidenceFileId,
      evidenceFileName: data.evidenceFileName,
      fileSize: file.size,
    });

    if (isNoJsUpload) {
      res.redirect("/claim/upload-evidence");
      this.#logUploadSuccess(req, isNoJsUpload, data.evidenceFileId);
      return;
    }

    res.status(HTTP_CREATED).json({
      success: {
        messageText: t("common.fileUpload.uploaded", {
          filename: file.originalname,
        }),
        messageHtml: t("common.fileUpload.uploaded", {
          filename: escapeHtml(file.originalname),
        }),
      },
      file: {
        filename: data.evidenceFileId,
        originalname: file.originalname,
      },
    });
    this.#logUploadSuccess(req, isNoJsUpload, data.evidenceFileId);
  }

  // Appends the file under a per-session lock, re-reading the persisted session first so the new
  // file is merged onto any uploads that completed while this request was in flight. Without this
  // the read-modify-write on the stale request snapshot loses concurrently uploaded files.
  async #appendUploadedFileToSession(
    req: Request,
    file: {
      evidenceFileId: string;
      evidenceFileName: string;
      fileSize: number | undefined;
    },
  ): Promise<void> {
    await runExclusivePerSession(req.sessionID, async () => {
      await this.#reloadSessionForAppend(req);
      this.#storeUploadedFile(
        req,
        file.evidenceFileId,
        file.evidenceFileName,
        file.fileSize,
      );
      await saveSession(req);
    });
  }

  async #reloadSessionForAppend(req: Request): Promise<void> {
    try {
      await reloadSession(req);
    } catch (err) {
      // Fall back to the in-request session snapshot; still persisted under the lock below.
      logger.logError({
        functionName: "uploadEvidenceAdaptor_appendUploadedFileToSession",
        message: "Failed to reload session before appending evidence",
        request: req,
        err,
        extraContext: { event: "claim_evidence_session_reload_failed" },
      });
    }
  }

  #logUploadSuccess(req: Request, isNoJsUpload: boolean, fileId: string): void {
    logger.logInfo({
      functionName: "uploadEvidenceAdaptor_handleUploadSuccess",
      message: "Evidence upload completed successfully",
      request: req,
      extraContext: {
        event: "evidence_uploaded",
        no_js_upload: isNoJsUpload,
        file_id: fileId,
      },
    });
  }

  #storeUploadedFile(
    req: Request,
    evidenceFileId: string,
    evidenceFileName: string,
    fileSize: number | undefined,
  ): void {
    if (
      isNonEmptyString(evidenceFileId) &&
      isNonEmptyString(evidenceFileName)
    ) {
      const existingFiles = req.session.claim?.evidenceFiles ?? [];
      if (existingFiles.some((existing) => existing.id === evidenceFileId)) {
        return;
      }

      req.session.claim = {
        ...req.session.claim,
        evidenceFiles: [
          ...existingFiles,
          {
            id: evidenceFileId,
            fileName: evidenceFileName,
            fileSize,
          },
        ],
      };
    }
  }

  #removeEvidenceFileFromSession(req: Request, evidenceFileId: string): void {
    const existingFiles = req.session.claim?.evidenceFiles ?? [];
    req.session.claim = {
      ...req.session.claim,
      evidenceFiles: existingFiles.filter((file) => file.id !== evidenceFileId),
    };
  }
}
