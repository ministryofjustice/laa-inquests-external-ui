import {
  CLAIM_FINAL_BILL_TEMPLATE_ALLOWED_FILE_TYPES,
  CLAIM_FINAL_BILL_TEMPLATE_MAX_FILE_SIZE_BYTES,
  CLAIM_FINAL_BILL_TEMPLATE_MAX_FILE_SIZE_MB,
  CLAIM_FINAL_BILL_TEMPLATE_TOO_SMALL_FILE_SIZE_BYTES,
} from "#src/infrastructure/locales/constants.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import type { ClaimFinalBillCostTemplate } from "#src/infrastructure/express/session/index.types.js";
import { FormValidator } from "#src/utils/FormValidator.js";
import { validateUploadedFile } from "#src/adaptors/presenters/claim/common/fileUploadValidator.utils.js";

export interface FinalBillTemplateError {
  templateError?: { text: string };
}

export class FinalBillTemplateValidator extends FormValidator {
  validateTemplateSelection(
    finalBillCostTemplate: ClaimFinalBillCostTemplate | undefined,
  ): Partial<FinalBillTemplateError> {
    if (finalBillCostTemplate === undefined) {
      return {
        templateError: {
          text: t("forms.finalBillTemplate.errors.FILE_REQUIRED"),
        },
      };
    }

    return {};
  }

  validateTemplateUploadFile(
    fileInput: Express.Multer.File | undefined,
    existingTemplate?: ClaimFinalBillCostTemplate,
  ): Partial<FinalBillTemplateError> {
    if (fileInput === undefined) {
      return {
        templateError: {
          text: t("forms.finalBillTemplate.errors.NO_FILE_CHOSEN"),
        },
      };
    }

    if (existingTemplate !== undefined) {
      return {
        templateError: {
          text: t("forms.finalBillTemplate.errors.ONLY_ONE_FILE_ALLOWED"),
        },
      };
    }

    const errorText = validateUploadedFile(fileInput, {
      allowedFileTypes: CLAIM_FINAL_BILL_TEMPLATE_ALLOWED_FILE_TYPES,
      maxFileSizeBytes: CLAIM_FINAL_BILL_TEMPLATE_MAX_FILE_SIZE_BYTES,
      emptyFileSizeBytes: CLAIM_FINAL_BILL_TEMPLATE_TOO_SMALL_FILE_SIZE_BYTES,
      invalidFileTypeMessage: (filename) =>
        t("forms.finalBillTemplate.errors.INVALID_FILE_TYPE", { filename }),
      fileTooLargeMessage: (filename) =>
        t("forms.finalBillTemplate.errors.FILE_TOO_LARGE", {
          filename,
          maxSize: CLAIM_FINAL_BILL_TEMPLATE_MAX_FILE_SIZE_MB,
        }),
      fileIsEmptyMessage: (filename) =>
        t("forms.finalBillTemplate.errors.FILE_IS_EMPTY", { filename }),
    });
    return errorText === undefined
      ? {}
      : { templateError: { text: errorText } };
  }
}
