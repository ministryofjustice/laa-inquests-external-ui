import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import { FormValidator } from "#src/utils/FormValidator.js";
import type {
  ProceedingsError,
  ProceedingsFormData,
} from "../models/form.types.js";

export class ProceedingsValidator extends FormValidator {
  validateProceedingInput(
    formBody: Partial<ProceedingsFormData>,
  ): Partial<ProceedingsError> {
    const errorSummaries: Partial<ProceedingsError> = {};

    const { "proceeding-option": proceedingOption } = formBody;

    if (typeof proceedingOption !== "string") {
      errorSummaries.noProceedingSelected = {
        text: t("forms.proceedings.errors.NO_PROCEEDING_SPECIFIED"),
      };
    }

    return errorSummaries;
  }
}
