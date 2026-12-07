import { FormValidator } from "#src/utils/FormValidator.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";

export interface CounselPayConfirmationError {
  counselPayConfirmationInputError?: { text: string };
}

export interface CounselPayConfirmationFormData {
  "counsel-bills-paid"?: string;
}

export class CounselPayConfirmationValidator extends FormValidator {
  validateConfirmation(
    formBody: Partial<CounselPayConfirmationFormData>,
  ): Partial<CounselPayConfirmationError> {
    const errorSummaries: Partial<CounselPayConfirmationError> = {};
    const { "counsel-bills-paid": counselBillsPaid } = formBody;

    if (counselBillsPaid !== "true") {
      errorSummaries.counselPayConfirmationInputError = {
        text: t("forms.counselPayConfirmation.errors.MISSING_CONFIRMATION"),
      };
    }

    return errorSummaries;
  }
}
