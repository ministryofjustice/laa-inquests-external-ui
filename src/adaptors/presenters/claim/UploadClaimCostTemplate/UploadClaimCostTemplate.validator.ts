import {
  CLAIM_COST_TEMPLATE_ALLOWED_FILE_TYPES,
  CLAIM_COST_TEMPLATE_MAX_FILE_SIZE_BYTES,
  CLAIM_COST_TEMPLATE_MAX_FILE_SIZE_MB,
  CLAIM_COST_TEMPLATE_TOO_SMALL_FILE_SIZE_BYTES,
} from "#src/infrastructure/locales/constants.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import type { ClaimCostTemplate } from "#src/infrastructure/express/session/index.types.js";
import { FormValidator } from "#src/utils/FormValidator.js";
import { validateUploadedFile } from "#src/adaptors/presenters/claim/common/fileUploadValidator.utils.js";

export interface UploadClaimCostTemplateError {
  templateError?: { text: string };
}

export class UploadClaimCostTemplateValidator extends FormValidator {
  validateTemplateSelection(
    claimCostTemplate: ClaimCostTemplate | undefined,
  ): Partial<UploadClaimCostTemplateError> {
    if (claimCostTemplate === undefined) {
      return {
        templateError: {
          text: t("forms.uploadClaimCostTemplate.errors.FILE_REQUIRED"),
        },
      };
    }

    return {};
  }

  validateTemplateUploadFile(
    fileInput: Express.Multer.File | undefined,
    existingTemplate?: ClaimCostTemplate,
  ): Partial<UploadClaimCostTemplateError> {
    if (fileInput === undefined) {
      return {
        templateError: {
          text: t("forms.uploadClaimCostTemplate.errors.NO_FILE_CHOSEN"),
        },
      };
    }

    if (existingTemplate !== undefined) {
      return {
        templateError: {
          text: t("forms.uploadClaimCostTemplate.errors.ONLY_ONE_FILE_ALLOWED"),
        },
      };
    }

    const errorText = validateUploadedFile(fileInput, {
      allowedFileTypes: CLAIM_COST_TEMPLATE_ALLOWED_FILE_TYPES,
      maxFileSizeBytes: CLAIM_COST_TEMPLATE_MAX_FILE_SIZE_BYTES,
      emptyFileSizeBytes: CLAIM_COST_TEMPLATE_TOO_SMALL_FILE_SIZE_BYTES,
      invalidFileTypeMessage: (filename) =>
        t("forms.uploadClaimCostTemplate.errors.INVALID_FILE_TYPE", {
          filename,
        }),
      fileTooLargeMessage: (filename) =>
        t("forms.uploadClaimCostTemplate.errors.FILE_TOO_LARGE", {
          filename,
          maxSize: CLAIM_COST_TEMPLATE_MAX_FILE_SIZE_MB,
        }),
      fileIsEmptyMessage: (filename) =>
        t("forms.uploadClaimCostTemplate.errors.FILE_IS_EMPTY", { filename }),
    });
    return errorText === undefined
      ? {}
      : { templateError: { text: errorText } };
  }
}
