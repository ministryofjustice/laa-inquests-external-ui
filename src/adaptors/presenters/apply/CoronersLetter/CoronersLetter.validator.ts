import type { UploadCoronersLetterError } from "#src/adaptors/presenters/apply/models/form.types.js";
import {
  CORONERS_LETTER_ALLOWED_FILE_TYPES,
  CORONERS_LETTER_MAX_FILE_SIZE_BYTES,
  CORONERS_LETTER_MAX_FILE_SIZE_MB,
  CORONERS_LETTER_TOO_SMALL_FILE_SIZE_BYTES,
} from "#src/infrastructure/locales/constants.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import { FormValidator } from "#src/utils/FormValidator.js";
import { validateUploadedFileName } from "#src/adaptors/presenters/claim/common/fileUploadValidator.utils.js";

export class UploadCoronersLetterValidator extends FormValidator {
  validateCoronersLetterSelection(
    coronersLetterId: string | undefined,
  ): Partial<UploadCoronersLetterError> {
    if (coronersLetterId === undefined || coronersLetterId === "") {
      return {
        coronersLetterError: {
          text: t("forms.coronersLetter.errors.NO_FILE_CHOSEN"),
        },
      };
    }

    return {};
  }

  validateCoronersLetterUploadFile(
    fileInput: Express.Multer.File | undefined,
    existingCoronersLetterId?: string,
  ): Partial<UploadCoronersLetterError> {
    if (fileInput === undefined) {
      return {
        coronersLetterError: {
          text: t("forms.coronersLetter.errors.NO_FILE_CHOSEN"),
        },
      };
    }

    if (
      existingCoronersLetterId !== undefined &&
      existingCoronersLetterId !== ""
    ) {
      return {
        coronersLetterError: {
          text: t("forms.coronersLetter.errors.ONLY_ONE_FILE_ALLOWED"),
        },
      };
    }

    const errorText = this.#validateFile(fileInput);
    return errorText === undefined
      ? {}
      : { coronersLetterError: { text: errorText } };
  }

  #validateFile(fileInput: Express.Multer.File): string | undefined {
    const fileNameError = validateUploadedFileName(fileInput.originalname);
    if (fileNameError !== undefined) {
      return fileNameError;
    }
    const { originalname: filename } = fileInput;
    if (!CORONERS_LETTER_ALLOWED_FILE_TYPES.includes(fileInput.mimetype)) {
      return t("forms.coronersLetter.errors.INVALID_FILE_TYPE", { filename });
    }
    if (fileInput.size > CORONERS_LETTER_MAX_FILE_SIZE_BYTES) {
      return t("forms.coronersLetter.errors.FILE_TOO_LARGE", {
        filename,
        maxSize: CORONERS_LETTER_MAX_FILE_SIZE_MB,
      });
    }
    if (fileInput.size === CORONERS_LETTER_TOO_SMALL_FILE_SIZE_BYTES) {
      return t("forms.coronersLetter.errors.FILE_IS_EMPTY", { filename });
    }
  }
}
