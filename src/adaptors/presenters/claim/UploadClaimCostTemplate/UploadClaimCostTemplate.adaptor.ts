import type { Request, Response } from "express";
import {
  EMPTY_ARR_LENGTH,
  HTTP_BAD_REQUEST,
  HTTP_CREATED,
  HTTP_INTERNAL_SERVER_ERROR,
  HTTP_SERVICE_UNAVAILABLE,
  HTTP_UNPROCESSABLE_CONTENT,
  MACROS_NOT_ALLOWED_REJECTION_CODE,
} from "#src/infrastructure/locales/constants.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import type { UploadEvidenceUseCase } from "#src/use-cases/claim/UploadEvidence.useCase.js";
import type { DeleteEvidenceUseCase } from "#src/use-cases/claim/DeleteEvidence.useCase.js";
import type { UploadEvidenceResponse } from "#src/adaptors/source/inquests-api/claim/UploadEvidence/models/UploadEvidence.types.js";
import type { UploadClaimCostTemplateValidator } from "./UploadClaimCostTemplate.validator.js";
import { logger } from "#src/infrastructure/logging/logger.js";
import { reportClientError } from "#src/infrastructure/logging/reportClientError.js";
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
const HTTP_SUCCESS = 200;

export class UploadClaimCostTemplateAdaptor {
  formValidator: UploadClaimCostTemplateValidator;
  uploadEvidenceUseCase: UploadEvidenceUseCase;
  deleteEvidenceUseCase: DeleteEvidenceUseCase;

  constructor(
    formValidator: UploadClaimCostTemplateValidator,
    uploadEvidenceUseCase: UploadEvidenceUseCase,
    deleteEvidenceUseCase: DeleteEvidenceUseCase,
  ) {
    this.formValidator = formValidator;
    this.uploadEvidenceUseCase = uploadEvidenceUseCase;
    this.deleteEvidenceUseCase = deleteEvidenceUseCase;
  }

  renderForm(req: Request, res: Response): void {
    const {
      locals: { csrfToken },
    } = res;

    if (req.query.from === "check-your-answers") {
      req.session.claim = {
        ...req.session.claim,
        returnToCheckYourAnswers: true,
      };
    }

    res.render("claim/upload-claim-cost-template", {
      csrfToken,
      uploadedFile: req.session.claim?.claimCostTemplate,
      uploadedFiles: this.#buildUploadedFiles(req),
      backHref:
        req.session.claim?.returnToCheckYourAnswers === true
          ? "/claim/check-your-answers"
          : "/claim/total-cost",
    });
  }

  processForm(req: Request, res: Response): void {
    const errors = this.formValidator.validateTemplateSelection(
      req.session.claim?.claimCostTemplate,
    );

    if (Object.keys(errors).length > EMPTY_ARR_LENGTH) {
      res.render("claim/upload-claim-cost-template", {
        csrfToken: res.locals.csrfToken,
        errorSummaries: errors,
        uploadedFile: req.session.claim?.claimCostTemplate,
        uploadedFiles: this.#buildUploadedFiles(req),
      });
    } else if (req.session.claim?.returnToCheckYourAnswers === true) {
      completeStepAndRedirect(
        req,
        res,
        "/claim/check-your-answers",
        JOURNEY_TYPES.CLAIM,
      );
    } else {
      completeStepAndRedirect(
        req,
        res,
        "/claim/upload-evidence",
        JOURNEY_TYPES.CLAIM,
      );
    }
  }

  async processTemplateUpload(req: Request, res: Response): Promise<void> {
    const { uploadMode } = req.body as { uploadMode?: string | string[] };
    const body = req.body as {
      delete?: string | string[];
      fileName?: string | string[];
      filename?: string | string[];
    };

    if (isHtmlUploadMode(uploadMode) && extractFileId(body) !== undefined) {
      await this.processTemplateDeleteNoJs(req, res);
      return;
    }

    const { file } = req;
    const isNoJs = isHtmlUploadMode(uploadMode);

    const errors = this.formValidator.validateTemplateUploadFile(
      file,
      req.session.claim?.claimCostTemplate,
    );
    if (Object.keys(errors).length > EMPTY_ARR_LENGTH) {
      logger.logWarn({
        functionName: "uploadClaimCostTemplateAdaptor_processTemplateUpload",
        message: "Claim cost template upload validation failed",
        request: req,
        extraContext: {
          event: "claim_cost_template_upload_validation_failed",
          no_js_upload: isNoJs,
          errors,
        },
      });
      this.#handleValidationFailure(req, res, errors, isNoJs);
    } else {
      const officeId = req.session.claim?.officeId;
      if (officeId === undefined || officeId === "") {
        logger.logWarn({
          functionName: "uploadClaimCostTemplateAdaptor_processTemplateUpload",
          message:
            "Claim cost template upload blocked: no claim case office in session",
          request: req,
          extraContext: {
            event: "claim_cost_template_upload_missing_office",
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
        this.#handleUploadSuccess({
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
          functionName: "uploadClaimCostTemplateAdaptor_processTemplateUpload",
          message: "Claim cost template upload did not complete successfully",
          request: req,
          extraContext: {
            event: "claim_cost_template_upload_failed",
            no_js_upload: isNoJs,
          },
        });
        this.#handleUploadFailure({ req, res, result, isNoJsUpload: isNoJs });
      }
    }
  }

  async processTemplateDelete(req: Request, res: Response): Promise<void> {
    const fileId = extractFileId(req.body as Record<string, unknown>);

    if (typeof fileId !== "string" || fileId === "") {
      logger.logWarn({
        functionName: "uploadClaimCostTemplateAdaptor_processTemplateDelete",
        message: "Claim cost template delete request missing file identifier",
        request: req,
        extraContext: {
          event: "claim_cost_template_delete_failed",
        },
      });
      reportClientError({
        message: "Claim cost template delete request missing file identifier",
        statusCode: HTTP_BAD_REQUEST,
        event: "claim_cost_template_delete_missing_file_id",
        route: "/claim/upload-claim-cost-template/delete",
        tags: { no_js_upload: false },
      });
      res.status(HTTP_BAD_REQUEST).json({
        error: {
          message: t("forms.uploadClaimCostTemplate.errors.NO_FILE_CHOSEN"),
        },
      });
      return;
    }

    const result = await this.deleteEvidenceUseCase.execute({
      evidenceFileId: fileId,
      accessToken: req.session.accessToken,
    });

    if (result.status !== "SUCCESS") {
      logger.logWarn({
        functionName: "uploadClaimCostTemplateAdaptor_processTemplateDelete",
        message: "Claim cost template delete failed",
        request: req,
        extraContext: {
          event: "claim_cost_template_delete_failed",
        },
      });
      res.status(HTTP_INTERNAL_SERVER_ERROR).json({
        error: { message: t("pages.error.serviceUnavailable") },
      });
      return;
    }

    this.#removeTemplateFromSession(req);
    res.status(HTTP_SUCCESS).json({ success: true });
  }

  async processTemplateDeleteNoJs(req: Request, res: Response): Promise<void> {
    const fileId = extractFileId(req.body as Record<string, unknown>);
    if (typeof fileId !== "string" || fileId === "") {
      reportClientError({
        message:
          "No-js claim cost template delete request missing file identifier",
        statusCode: HTTP_BAD_REQUEST,
        event: "claim_cost_template_delete_missing_file_id",
        route: "/claim/upload-claim-cost-template/upload",
        tags: { no_js_upload: true },
      });
      this.#renderNoJsError(
        req,
        res,
        t("forms.uploadClaimCostTemplate.errors.NO_FILE_CHOSEN"),
        HTTP_BAD_REQUEST,
      );
      return;
    }

    const result = await this.deleteEvidenceUseCase.execute({
      evidenceFileId: fileId,
      accessToken: req.session.accessToken,
    });

    if (result.status !== "SUCCESS") {
      this.#renderNoJsError(
        req,
        res,
        t("pages.error.serviceUnavailable"),
        HTTP_SERVICE_UNAVAILABLE,
      );
      return;
    }

    this.#removeTemplateFromSession(req);
    res.redirect("/claim/upload-claim-cost-template");
  }

  #renderNoJsError(
    req: Request,
    res: Response,
    errorText: string,
    statusCode: number,
  ): void {
    res.status(statusCode).render("claim/upload-claim-cost-template", {
      csrfToken: res.locals.csrfToken,
      errorSummaries: {
        templateError: { text: errorText },
      },
      uploadedFile: req.session.claim?.claimCostTemplate,
      uploadedFiles: this.#buildUploadedFiles(req),
    });
  }

  #buildUploadedFiles(req: Request): Array<{
    message: { text: string };
    fileName: string;
    originalFileName: string;
    deleteButton: { text: string };
  }> {
    const template = req.session.claim?.claimCostTemplate;

    return template === undefined
      ? []
      : [
          {
            message: { text: template.costTemplateFilename },
            fileName: template.costTemplateId,
            originalFileName: template.costTemplateFilename,
            deleteButton: { text: t("common.delete") },
          },
        ];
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
    errors: { templateError?: { text: string } },
    isNoJsUpload: boolean,
  ): void {
    const message =
      errors.templateError?.text ??
      t("forms.uploadClaimCostTemplate.errors.NO_FILE_CHOSEN");

    reportClientError({
      message: "Claim cost template upload validation failed",
      statusCode: isNoJsUpload ? HTTP_BAD_REQUEST : HTTP_UNPROCESSABLE_CONTENT,
      event: "claim_cost_template_upload_validation_failed",
      route: "/claim/upload-claim-cost-template/upload",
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
      const rejectionKey =
        result.code === MACROS_NOT_ALLOWED_REJECTION_CODE
          ? "forms.uploadClaimCostTemplate.errors.MACROS_NOT_ALLOWED"
          : "forms.uploadClaimCostTemplate.errors.INVALID_FILE_TYPE";
      return {
        message: t(rejectionKey, { filename: req.file!.originalname }),
        jsStatusCode: HTTP_UNPROCESSABLE_CONTENT,
        noJsStatusCode: HTTP_BAD_REQUEST,
      };
    } else {
      return {
        message: resolveUploadFailureMessage(
          result,
          t("forms.uploadClaimCostTemplate.errors.FILE_SCAN_FOUND_VIRUS", {
            filename: req.file!.originalname,
          }),
          t("pages.error.serviceUnavailable"),
        ),
        jsStatusCode: HTTP_SERVICE_UNAVAILABLE,
        noJsStatusCode: HTTP_SERVICE_UNAVAILABLE,
      };
    }
  }

  #handleUploadSuccess(options: {
    req: Request;
    res: Response;
    data: { evidenceFileId: string; evidenceFileName: string };
    file: Express.Multer.File;
    isNoJsUpload: boolean;
  }): void {
    const { req, res, data, file, isNoJsUpload } = options;

    this.#storeUploadedTemplate(
      req,
      data.evidenceFileId,
      data.evidenceFileName,
      file.size,
    );

    if (isNoJsUpload) {
      res.redirect("/claim/upload-claim-cost-template");
      this.#logUploadSuccess(req, isNoJsUpload);
      return;
    }

    // ensure the session is persisted before the client's next request arrives
    req.session.save((err: unknown) => {
      if (err !== null && err !== undefined) {
        logger.logError({
          functionName: "uploadClaimCostTemplateAdaptor_handleUploadSuccess",
          message: "Failed to save session after claim cost template upload",
          request: req,
          err,
        });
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
      this.#logUploadSuccess(req, isNoJsUpload);
    });
  }

  #logUploadSuccess(req: Request, isNoJsUpload: boolean): void {
    logger.logInfo({
      functionName: "uploadClaimCostTemplateAdaptor_handleUploadSuccess",
      message: "Claim cost template upload completed successfully",
      request: req,
      extraContext: {
        event: "claim_cost_template_upload_completed",
        no_js_upload: isNoJsUpload,
      },
    });
  }

  #storeUploadedTemplate(
    req: Request,
    costTemplateId: string,
    costTemplateFilename: string,
    costTemplateFileSize: number | undefined,
  ): void {
    if (
      isNonEmptyString(costTemplateId) &&
      isNonEmptyString(costTemplateFilename)
    ) {
      req.session.claim = {
        ...req.session.claim,
        claimCostTemplate: {
          costTemplateId,
          costTemplateFilename,
          costTemplateFileSize,
        },
      };
    }
  }

  #removeTemplateFromSession(req: Request): void {
    req.session.claim = {
      ...req.session.claim,
      claimCostTemplate: undefined,
    };
  }
}
