import { FormValidator } from "#src/utils/FormValidator.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";

export interface NumberOfCounselError {
  numberOfCounselInputError?: { text: string };
}

export interface NumberOfCounselFormData {
  "number-of-counsel"?: string;
}

export class NumberOfCounselValidator extends FormValidator {
  validateNumberOfCounsel(
    formBody: Partial<NumberOfCounselFormData>,
  ): Partial<NumberOfCounselError> {
    const errorSummaries: Partial<NumberOfCounselError> = {};
    const { "number-of-counsel": numberOfCounsel } = formBody;

    if (typeof numberOfCounsel !== "string") {
      errorSummaries.numberOfCounselInputError = {
        text: t("forms.numberOfCounsel.errors.MISSING_NUMBER_OF_COUNSEL"),
      };
    }

    return errorSummaries;
  }
}
