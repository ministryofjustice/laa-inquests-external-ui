import { FormValidator } from "#src/utils/FormValidator.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";

export interface RecoveryCostMadeError {
  recoveryCostMadeInputError?: { text: string };
}

export interface RecoveryCostMadeFormData {
  "recovery-cost-made"?: string;
}

export class RecoveryCostMadeValidator extends FormValidator {
  validateRecoveryCostMade(
    formBody: Partial<RecoveryCostMadeFormData>,
  ): Partial<RecoveryCostMadeError> {
    const errorSummaries: Partial<RecoveryCostMadeError> = {};
    const { "recovery-cost-made": recoveryCostMade } = formBody;

    if (typeof recoveryCostMade !== "string") {
      errorSummaries.recoveryCostMadeInputError = {
        text: t("forms.recoveryCostMade.errors.MISSING_SELECTION"),
      };
    }

    return errorSummaries;
  }
}
