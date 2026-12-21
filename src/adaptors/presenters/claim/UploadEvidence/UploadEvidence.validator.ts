import {
  CLAIM_EVIDENCE_ALLOWED_FILE_TYPES,
  CLAIM_EVIDENCE_MAX_FILE_SIZE_BYTES,
  CLAIM_EVIDENCE_MAX_FILE_SIZE_MB,
  CLAIM_EVIDENCE_TOO_SMALL_FILE_SIZE_BYTES,
  EMPTY_ARR_LENGTH,
} from "#src/infrastructure/locales/constants.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import { FormValidator } from "#src/utils/FormValidator.js";
import { validateUploadedFile } from "#src/adaptors/presenters/claim/common/fileUploadValidator.utils.js";

export interface UploadEvidenceError {
  evidenceError?: { text: string };
}

export class UploadEvidenceValidator extends FormValidator {
  validateEvidenceSelection(
    evidenceFiles: Array<{ id: string; fileName: string }> | undefined,
  ): Partial<UploadEvidenceError> {
    if (
      !Array.isArray(evidenceFiles) ||
      evidenceFiles.length === EMPTY_ARR_LENGTH
    ) {
      return {
        evidenceError: {
          text: t("forms.claimEvidence.errors.MINIMUM_ONE_FILE_REQUIRED"),
        },
      };
    }

    return {};
  }

  validateEvidenceUploadFile(
    fileInput: Express.Multer.File | undefined,
  ): Partial<UploadEvidenceError> {
    if (fileInput === undefined) {
      return {
        evidenceError: { text: t("forms.claimEvidence.errors.NO_FILE_CHOSEN") },
      };
    }

    const errorText = validateUploadedFile(fileInput, {
      allowedFileTypes: CLAIM_EVIDENCE_ALLOWED_FILE_TYPES,
      maxFileSizeBytes: CLAIM_EVIDENCE_MAX_FILE_SIZE_BYTES,
      emptyFileSizeBytes: CLAIM_EVIDENCE_TOO_SMALL_FILE_SIZE_BYTES,
      invalidFileTypeMessage: (filename) =>
        t("forms.claimEvidence.errors.INVALID_FILE_TYPE", { filename }),
      fileTooLargeMessage: (filename) =>
        t("forms.claimEvidence.errors.FILE_TOO_LARGE", {
          filename,
          maxSize: CLAIM_EVIDENCE_MAX_FILE_SIZE_MB,
        }),
      fileIsEmptyMessage: (filename) =>
        t("forms.claimEvidence.errors.FILE_IS_EMPTY", { filename }),
    });
    return errorText === undefined
      ? {}
      : { evidenceError: { text: errorText } };
  }
}
