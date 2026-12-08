import { FormValidator } from "#src/utils/FormValidator.js";
import { MAX_MONETARY_INPUT_LENGTH } from "#src/infrastructure/locales/constants.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";

const VALID_MONETARY_INPUT_REGEX = /^(?:[0-9]+(?:\.[0-9]{1,2})?)$/v;

export interface FinancialRecoveryCostsFormData {
  costs?: string;
  damages?: string;
  interest?: string;
  "previous-pre-certificate-costs"?: string;
}

export interface FinancialRecoveryCostsError {
  costsInputError?: { text: string };
  damagesInputError?: { text: string };
  interestInputError?: { text: string };
  previousPreCertificateCostsInputError?: { text: string };
}

export class FinancialRecoveryCostsValidator extends FormValidator {
  validateFinancialRecoveryCosts(
    formBody: Partial<FinancialRecoveryCostsFormData>,
  ): Partial<FinancialRecoveryCostsError> {
    const costs = this.#normaliseInput(formBody.costs);
    const damages = this.#normaliseInput(formBody.damages);
    const interest = this.#normaliseInput(formBody.interest);
    const previousPreCertificateCosts = this.#normaliseInput(
      formBody["previous-pre-certificate-costs"],
    );

    const errorSummaries: Partial<FinancialRecoveryCostsError> = {
      ...this.#validateField(costs, {
        invalidMessage: t("forms.financialRecoveryCosts.errors.INVALID_COSTS"),
        tooLongMessage: t(
          "forms.financialRecoveryCosts.errors.COSTS_TOO_LONG",
          {
            max: MAX_MONETARY_INPUT_LENGTH,
          },
        ),
        errorKey: "costsInputError",
      }),
      ...this.#validateField(damages, {
        invalidMessage: t(
          "forms.financialRecoveryCosts.errors.INVALID_DAMAGES",
        ),
        tooLongMessage: t(
          "forms.financialRecoveryCosts.errors.DAMAGES_TOO_LONG",
          { max: MAX_MONETARY_INPUT_LENGTH },
        ),
        errorKey: "damagesInputError",
      }),
      ...this.#validateField(interest, {
        invalidMessage: t(
          "forms.financialRecoveryCosts.errors.INVALID_INTEREST",
        ),
        tooLongMessage: t(
          "forms.financialRecoveryCosts.errors.INTEREST_TOO_LONG",
          { max: MAX_MONETARY_INPUT_LENGTH },
        ),
        errorKey: "interestInputError",
      }),
      ...this.#validateField(previousPreCertificateCosts, {
        invalidMessage: t(
          "forms.financialRecoveryCosts.errors.INVALID_PREVIOUS_PRE_CERTIFICATE_COSTS",
        ),
        tooLongMessage: t(
          "forms.financialRecoveryCosts.errors.PREVIOUS_PRE_CERTIFICATE_COSTS_TOO_LONG",
          { max: MAX_MONETARY_INPUT_LENGTH },
        ),
        errorKey: "previousPreCertificateCostsInputError",
      }),
    };

    return errorSummaries;
  }

  #validateField(
    inputValue: string | undefined,
    messages: {
      invalidMessage: string;
      tooLongMessage: string;
      errorKey: keyof FinancialRecoveryCostsError;
    },
  ): Partial<FinancialRecoveryCostsError> {
    const { invalidMessage, errorKey } = messages;

    if (inputValue === undefined) {
      return {};
    }

    if (this.exceedsMaxLength(inputValue, MAX_MONETARY_INPUT_LENGTH)) {
      return { [errorKey]: { text: messages.tooLongMessage } };
    }

    if (!this.#isValidMonetaryValue(inputValue)) {
      return { [errorKey]: { text: invalidMessage } };
    }

    return {};
  }

  #normaliseInput(inputValue: string | undefined): string | undefined {
    if (typeof inputValue !== "string") {
      return undefined;
    }

    const trimmedInput = inputValue.trim();

    if (trimmedInput === "") {
      return undefined;
    }

    return trimmedInput;
  }

  #isValidMonetaryValue(inputValue: string): boolean {
    return VALID_MONETARY_INPUT_REGEX.test(inputValue);
  }
}
