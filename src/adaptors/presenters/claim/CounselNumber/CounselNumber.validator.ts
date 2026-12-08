import { FormValidator } from "#src/utils/FormValidator.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";

export interface CounselNumberError {
  counselNumberInputError?: { text: string };
}

export interface CounselNumberFormData {
  "counsel-number"?: string;
}

export class CounselNumberValidator extends FormValidator {
  validateCounselNumber(
    formBody: Partial<CounselNumberFormData>,
  ): Partial<CounselNumberError> {
    const errorSummaries: Partial<CounselNumberError> = {};
    const { "counsel-number": counselNumber } = formBody;

    if (typeof counselNumber !== "string") {
      errorSummaries.counselNumberInputError = {
        text: t("forms.counselNumber.errors.MISSING_COUNSEL_NUMBER"),
      };
    }

    return errorSummaries;
  }
}
