import { FormValidator } from "#src/utils/FormValidator.js";
import { MAX_CHARACTER_LENGTH } from "#src/infrastructure/locales/constants.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";

export interface PayingPartyError {
  payingPartyInputError?: { text: string };
}

export interface PayingPartyFormData {
  "paying-party"?: string;
}

export class PayingPartyValidator extends FormValidator {
  validatePayingParty(
    formBody: Partial<PayingPartyFormData>,
  ): Partial<PayingPartyError> {
    const errorSummaries: Partial<PayingPartyError> = {};
    const { "paying-party": payingParty } = formBody;

    const payingPartyError = this.validatePartyNameInput(payingParty, {
      missing: t("forms.payingParty.errors.MISSING_PAYING_PARTY"),
      invalidCharacters: t(
        "forms.payingParty.errors.INVALID_PAYING_PARTY_CHARACTERS",
      ),
      exceedsMaxLength: t(
        "forms.payingParty.errors.PAYING_PARTY_EXCEEDS_MAX_CHARACTER_LENGTH",
        { max: MAX_CHARACTER_LENGTH },
      ),
    });
    if (payingPartyError !== undefined) {
      errorSummaries.payingPartyInputError = payingPartyError;
    }

    return errorSummaries;
  }
}
