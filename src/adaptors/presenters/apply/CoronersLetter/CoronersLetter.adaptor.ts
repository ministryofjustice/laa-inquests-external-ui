import type { Request, Response } from "express";
import type { UploadCoronersLetterUseCase } from "#src/use-cases/apply/coronersLetter/UploadCoronersLetter.useCase.js";
import type { DeleteCoronersLetterUseCase } from "#src/use-cases/apply/coronersLetter/DeleteCoronersLetter.useCase.js";
import type { UploadCoronersLetterValidator } from "./CoronersLetter.validator.js";
import type { UploadCoronersLetterResponse } from "#src/adaptors/source/inquests-api/apply/UploadCoronersLetter/models/UploadCoronersLetter.types.js";
import {
  EMPTY_ARR_LENGTH,
  HTTP_BAD_REQUEST,
  HTTP_CREATED,
  HTTP_INTERNAL_SERVER_ERROR,
  HTTP_SERVICE_UNAVAILABLE,
  HTTP_UNPROCESSABLE_CONTENT,
} from "#src/infrastructure/locales/constants.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import { logger } from "#src/infrastructure/logging/logger.js";
import { saveSession } from "#src/infrastructure/express/session/sessionConcurrency.js";
import { reportClientError } from "#src/infrastructure/logging/reportClientError.js";
import {
  buildJsonUploadErrorResponse,
  isNonEmptyString,
  extractFileId,
  isHtmlUploadMode,
  resolveUploadFailureMessage,
} from "#src/adaptors/presenters/claim/common/fileUploadPresenter.utils.js";
import { completeStepAndRedirect } from "#src/adaptors/presenters/utils/journeyStepHelper.js";
import { escapeHtml } from "#src/utils/html.js";
import { JOURNEY_TYPES } from "#src/infrastructure/config/journeySequences.js";

const HTTP_SUCCESS = 200;

export class CoronersLetterAdaptor {
  formValidator: UploadCoronersLetterValidator;
  uploadCoronersLetterUseCase: UploadCoronersLetterUseCase;
  deleteCoronersLetterUseCase: DeleteCoronersLetterUseCase;

  constructor(
    formValidator: UploadCoronersLetterValidator,
    uploadCoronersLetterUseCase: UploadCoronersLetterUseCase,
    deleteCoronersLetterUseCase: DeleteCoronersLetterUseCase,
  ) {
    this.formValidator = formValidator;
    this.uploadCoronersLetterUseCase = uploadCoronersLetterUseCase;
    this.deleteCoronersLetterUseCase = deleteCoronersLetterUseCase;
  }

  renderUploadCoronersLetterForm(req: Request, res: Response): void {
    const {
      locals: { csrfToken },
    } = res;

    this.#captureCheckYourAnswersEntry(req);

    res.render("apply/upload-coroners-letter", {
      csrfToken,
      uploadedFile: this.#buildUploadedFile(req),
      backHref: this.#resolveBackHref(req),
    });
  }

  processCoronersLetterContinue(req: Request, res: Response): void {
    const errors = this.formValidator.validateCoronersLetterSelection(
      req.session.coronersLetterId,
    );

    if (Object.keys(errors).length > EMPTY_ARR_LENGTH) {
      res.render("apply/upload-coroners-letter", {
        csrfToken: res.locals.csrfToken,
        errorSummaries: errors,
        uploadedFile: this.#buildUploadedFile(req),
        backHref: this.#resolveBackHref(req),
      });
      return;
    }

    req.session.returnToApplyCheckYourAnswers = undefined;
    completeStepAndRedirect(
      req,
      res,
      "/apply/check-your-answers",
      JOURNEY_TYPES.APPLY,
    );
  }

  async processCoronersLetterUpload(
    req: Request,
    res: Response,
  ): Promise<void> {
    const { uploadMode } = req.body as { uploadMode?: string | string[] };
    const body = req.body as {
      delete?: string | string[];
      fileName?: string | string[];
      filename?: string | string[];
    };

    if (isHtmlUploadMode(uploadMode) && extractFileId(body) !== undefined) {
      await this.processCoronersLetterDeleteNoJs(req, res);
      return;
    }

    const { file } = req;
    const isNoJs = isHtmlUploadMode(uploadMode);

    const errors = this.formValidator.validateCoronersLetterUploadFile(
      file,
      req.session.coronersLetterId,
    );
    if (Object.keys(errors).length > EMPTY_ARR_LENGTH) {
      logger.logWarn({
        functionName: "coronersLetterAdaptor_processCoronersLetterUpload",
        message: "Coroners letter upload validation failed",
        request: req,
        extraContext: {
          event: "apply_coroners_letter_upload_validation_failed",
          no_js_upload: isNoJs,
          errors,
        },
      });
      this.#handleValidationFailure(req, res, errors, isNoJs);
    } else {
      const result = await this.uploadCoronersLetterUseCase.execute({
        buffer: file!.buffer,
        mimetype: file!.mimetype,
        originalname: file!.originalname,
        officeId: req.session.selectedOfficeId!,
        accessToken: req.session.accessToken,
      });

      if (result.status === "SUCCESS") {
        await this.#handleUploadSuccess({
          req,
          res,
          data: {
            coronersLetterId: result.coronersLetterId,
            coronersLetterFileName: result.coronersLetterFileName,
          },
          isNoJsUpload: isNoJs,
        });
      } else {
        logger.logWarn({
          functionName: "coronersLetterAdaptor_processCoronersLetterUpload",
          message: "Coroners letter upload did not complete successfully",
          request: req,
          extraContext: {
            event: "apply_coroners_letter_upload_failed",
            no_js_upload: isNoJs,
          },
        });
        this.#handleUploadFailure({ req, res, result, isNoJsUpload: isNoJs });
      }
    }
  }

  async processCoronersLetterDelete(
    req: Request,
    res: Response,
  ): Promise<void> {
    const coronersLetterId = extractFileId(req.body as Record<string, unknown>);

    if (typeof coronersLetterId !== "string" || coronersLetterId === "") {
      logger.logWarn({
        functionName: "coronersLetterAdaptor_processCoronersLetterDelete",
        message: "Coroners letter delete request missing file identifier",
        request: req,
        extraContext: {
          event: "apply_coroners_letter_delete_failed",
        },
      });
      reportClientError({
        message: "Coroners letter delete request missing file identifier",
        statusCode: HTTP_BAD_REQUEST,
        event: "apply_coroners_letter_delete_missing_file_id",
        route: "/apply/upload-coroners-letter/delete",
        tags: { no_js_upload: false },
      });
      res.status(HTTP_BAD_REQUEST).json({
        error: { message: t("forms.coronersLetter.errors.NO_FILE_CHOSEN") },
      });
      return;
    }

    const result = await this.deleteCoronersLetterUseCase.execute({
      coronersLetterId,
      accessToken: req.session.accessToken,
    });

    if (result.status !== "SUCCESS") {
      logger.logWarn({
        functionName: "coronersLetterAdaptor_processCoronersLetterDelete",
        message: "Coroners letter delete failed",
        request: req,
        extraContext: {
          event: "apply_coroners_letter_delete_failed",
        },
      });
      res.status(HTTP_INTERNAL_SERVER_ERROR).json({
        error: { message: t("pages.error.serviceUnavailable") },
      });
      return;
    }

    this.#removeCoronersLetterFromSession(req);
    res.status(HTTP_SUCCESS).json({ success: true });
  }

  async processCoronersLetterDeleteNoJs(
    req: Request,
    res: Response,
  ): Promise<void> {
    const coronersLetterId = extractFileId(req.body as Record<string, unknown>);

    if (typeof coronersLetterId !== "string" || coronersLetterId === "") {
      reportClientError({
        message: "No-js coroners letter delete request missing file identifier",
        statusCode: HTTP_BAD_REQUEST,
        event: "apply_coroners_letter_delete_missing_file_id",
        route: "/apply/upload-coroners-letter/upload",
        tags: { no_js_upload: true },
      });
      this.#renderNoJsError(
        req,
        res,
        t("forms.coronersLetter.errors.NO_FILE_CHOSEN"),
        HTTP_BAD_REQUEST,
      );
      return;
    }

    const result = await this.deleteCoronersLetterUseCase.execute({
      coronersLetterId,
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

    this.#removeCoronersLetterFromSession(req);
    res.redirect("/apply/upload-coroners-letter");
  }

  #renderNoJsError(
    req: Request,
    res: Response,
    errorText: string,
    statusCode: number,
  ): void {
    res.status(statusCode).render("apply/upload-coroners-letter", {
      csrfToken: res.locals.csrfToken ?? req.csrfToken?.(),
      errorSummaries: {
        coronersLetterError: { text: errorText },
      },
      uploadedFile: this.#buildUploadedFile(req),
      backHref: this.#resolveBackHref(req),
    });
  }

  #buildUploadedFile(req: Request):
    | {
        message: { text: string };
        fileName: string;
        originalFileName: string;
        deleteButton: { text: string };
      }
    | undefined {
    const { session } = req;
    const { coronersLetterId, coronersLetterFileName } = session;

    if (
      coronersLetterId === undefined ||
      coronersLetterFileName === undefined
    ) {
      return undefined;
    } else {
      return {
        message: { text: coronersLetterFileName },
        fileName: coronersLetterId,
        originalFileName: coronersLetterFileName,
        deleteButton: { text: t("common.delete") },
      };
    }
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
    errors: { coronersLetterError?: { text: string } },
    isNoJsUpload: boolean,
  ): void {
    const message =
      errors.coronersLetterError?.text ??
      t("forms.coronersLetter.errors.NO_FILE_CHOSEN");

    reportClientError({
      message: "Coroners letter upload validation failed",
      statusCode: isNoJsUpload ? HTTP_BAD_REQUEST : HTTP_UNPROCESSABLE_CONTENT,
      event: "apply_coroners_letter_upload_validation_failed",
      route: "/apply/upload-coroners-letter/upload",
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
    result: UploadCoronersLetterResponse;
    isNoJsUpload: boolean;
  }): void {
    const { req, res, result, isNoJsUpload } = options;
    if (isNoJsUpload && result.status === "UPLOAD_REJECTED") {
      res.status(HTTP_INTERNAL_SERVER_ERROR).render("main/error", {
        status: HTTP_INTERNAL_SERVER_ERROR,
        message: t("pages.error.internalServerError"),
      });
      return;
    }
    const message = resolveUploadFailureMessage(
      result,
      t("forms.coronersLetter.errors.FILE_SCAN_FOUND_VIRUS", {
        filename: req.file!.originalname,
      }),
      t("pages.error.serviceUnavailable"),
    );

    if (isNoJsUpload) {
      this.#renderNoJsError(req, res, message, HTTP_SERVICE_UNAVAILABLE);
    } else {
      this.#renderJsonUploadError(
        res,
        message,
        req.file?.originalname,
        HTTP_SERVICE_UNAVAILABLE,
      );
    }
  }

  async #handleUploadSuccess(options: {
    req: Request;
    res: Response;
    data: { coronersLetterId: string; coronersLetterFileName: string };
    isNoJsUpload: boolean;
  }): Promise<void> {
    const { req, res, data, isNoJsUpload } = options;

    this.#storeUploadedCoronersLetter(
      req,
      data.coronersLetterId,
      data.coronersLetterFileName,
    );

    if (isNoJsUpload) {
      await saveSession(req);
      res.redirect("/apply/upload-coroners-letter");
      this.#logUploadSuccess(req, isNoJsUpload, data.coronersLetterId);
      return;
    }

    // ensure the session is persisted before the client's next request arrives
    req.session.save((err: unknown) => {
      if (err !== null && err !== undefined) {
        logger.logError({
          functionName: "coronersLetterAdaptor_handleUploadSuccess",
          message: "Failed to save session after coroners letter upload",
          request: req,
          err,
        });
      }

      res.status(HTTP_CREATED).json({
        success: {
          messageText: t("common.fileUpload.uploaded", {
            filename: data.coronersLetterFileName,
          }),
          messageHtml: t("common.fileUpload.uploaded", {
            filename: escapeHtml(data.coronersLetterFileName),
          }),
        },
        file: {
          filename: data.coronersLetterId,
          originalname: data.coronersLetterFileName,
        },
      });
      this.#logUploadSuccess(req, isNoJsUpload, data.coronersLetterId);
    });
  }

  #logUploadSuccess(req: Request, isNoJsUpload: boolean, fileId: string): void {
    logger.logInfo({
      functionName: "coronersLetterAdaptor_handleUploadSuccess",
      message: "Coroners letter upload completed successfully",
      request: req,
      extraContext: {
        event: "coroners_letter_uploaded",
        no_js_upload: isNoJsUpload,
        file_id: fileId,
      },
    });
  }

  #storeUploadedCoronersLetter(
    req: Request,
    coronersLetterId: string,
    coronersLetterFileName: string,
  ): void {
    if (
      isNonEmptyString(coronersLetterId) &&
      isNonEmptyString(coronersLetterFileName)
    ) {
      req.session.coronersLetterId = coronersLetterId;
      req.session.coronersLetterFileName = coronersLetterFileName;
    }
  }

  #removeCoronersLetterFromSession(req: Request): void {
    req.session.coronersLetterId = undefined;
    req.session.coronersLetterFileName = undefined;
  }

  #captureCheckYourAnswersEntry(req: Request): void {
    if (req.query.from === "check-your-answers") {
      req.session.returnToApplyCheckYourAnswers = true;
    }
  }

  #resolveBackHref(req: Request): string {
    if (req.session.returnToApplyCheckYourAnswers === true) {
      return "/apply/check-your-answers";
    }

    return "/apply/public-authority";
  }
}
