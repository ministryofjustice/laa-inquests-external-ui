import { FormValidator } from "#src/utils/FormValidator.js";
import {
  MAX_MONETARY_INPUT_LENGTH,
  TOTAL_CLAIM_ERROR,
} from "#src/infrastructure/locales/constants.js";

const VALID_MONETARY_INPUT_REGEX = /^(?:[0-9]+(?:\.[0-9]{1,2})?)$/v;
const PENCE_DIVISOR = 100;

export interface TotalClaimCostFormData {
  "zero-vat-total"?: string;
  "net-total"?: string;
  "gross-total"?: string;
}

export interface TotalClaimCostError {
  zeroVatTotalInputError?: { text: string };
  netTotalInputError?: { text: string };
  grossTotalInputError?: { text: string };
}

interface NormalisedTotalClaimCostFormData {
  zeroVatTotal?: string;
  netTotal?: string;
  grossTotal?: string;
}

export class TotalClaimCostValidator extends FormValidator {
  validateTotalClaimCost(
    formBody: Partial<TotalClaimCostFormData>,
    claimSubtype?: string,
  ): Partial<TotalClaimCostError> {
    const normalisedForm = this.#normaliseFormData(formBody);

    if (this.#isAllFieldsBlank(normalisedForm)) {
      return {
        zeroVatTotalInputError: {
          text: TOTAL_CLAIM_ERROR.MISSING_TOTAL_CLAIM_COST,
        },
      };
    }

    const errorSummaries = this.#buildFieldFormatErrors(normalisedForm);

    const missingGrossTotalError =
      this.#validateGrossTotalIsPresentWhenNetTotalEntered(
        normalisedForm,
        errorSummaries,
      );

    if (missingGrossTotalError !== undefined) {
      return {
        ...errorSummaries,
        grossTotalInputError: {
          text: missingGrossTotalError,
        },
      };
    }

    if (errorSummaries.zeroVatTotalInputError !== undefined) {
      return errorSummaries;
    }

    if (errorSummaries.netTotalInputError !== undefined) {
      return errorSummaries;
    }

    if (errorSummaries.grossTotalInputError !== undefined) {
      return errorSummaries;
    }

    const profitCostError = this.#checkProfitCostMixedVat(
      normalisedForm,
      claimSubtype,
    );
    if (profitCostError !== undefined) {
      return {
        ...errorSummaries,
        zeroVatTotalInputError: { text: profitCostError },
      };
    }

    const netHigherThanGrossError =
      this.#checkNetNotHigherThanGross(normalisedForm);
    if (netHigherThanGrossError !== undefined) {
      return {
        ...errorSummaries,
        netTotalInputError: { text: netHigherThanGrossError },
      };
    }

    return errorSummaries;
  }

  validateFinalBillTotal(
    formBody: Partial<TotalClaimCostFormData>,
  ): Partial<TotalClaimCostError> {
    const grossTotal = this.#normaliseInput(formBody["gross-total"]);

    if (grossTotal === undefined) {
      return {
        grossTotalInputError: {
          text: TOTAL_CLAIM_ERROR.MISSING_FINAL_BILL_GROSS_TOTAL,
        },
      };
    }

    if (grossTotal.length > MAX_MONETARY_INPUT_LENGTH) {
      return {
        grossTotalInputError: {
          text: TOTAL_CLAIM_ERROR.FINAL_BILL_GROSS_TOTAL_TOO_LONG,
        },
      };
    }

    if (!this.#hasValidMonetaryValue(grossTotal)) {
      return {
        grossTotalInputError: {
          text: TOTAL_CLAIM_ERROR.INVALID_FINAL_BILL_GROSS_TOTAL,
        },
      };
    }

    return {};
  }

  #normaliseFormData(
    formBody: Partial<TotalClaimCostFormData>,
  ): NormalisedTotalClaimCostFormData {
    return {
      zeroVatTotal: this.#normaliseInput(formBody["zero-vat-total"]),
      netTotal: this.#normaliseInput(formBody["net-total"]),
      grossTotal: this.#normaliseInput(formBody["gross-total"]),
    };
  }

  #buildFieldFormatErrors(
    formData: NormalisedTotalClaimCostFormData,
  ): Partial<TotalClaimCostError> {
    const errorSummaries: Partial<TotalClaimCostError> = {};

    if (
      this.exceedsMaxLength(formData.zeroVatTotal, MAX_MONETARY_INPUT_LENGTH)
    ) {
      errorSummaries.zeroVatTotalInputError = {
        text: TOTAL_CLAIM_ERROR.ZERO_VAT_TOTAL_TOO_LONG,
      };
    } else if (
      formData.zeroVatTotal !== undefined &&
      !this.#hasValidMonetaryValue(formData.zeroVatTotal)
    ) {
      errorSummaries.zeroVatTotalInputError = {
        text: TOTAL_CLAIM_ERROR.INVALID_ZERO_VAT_TOTAL,
      };
    }

    if (this.exceedsMaxLength(formData.netTotal, MAX_MONETARY_INPUT_LENGTH)) {
      errorSummaries.netTotalInputError = {
        text: TOTAL_CLAIM_ERROR.NET_TOTAL_TOO_LONG,
      };
    } else if (
      formData.netTotal !== undefined &&
      !this.#hasValidMonetaryValue(formData.netTotal)
    ) {
      errorSummaries.netTotalInputError = {
        text: TOTAL_CLAIM_ERROR.INVALID_NET_TOTAL,
      };
    }

    if (this.exceedsMaxLength(formData.grossTotal, MAX_MONETARY_INPUT_LENGTH)) {
      errorSummaries.grossTotalInputError = {
        text: TOTAL_CLAIM_ERROR.GROSS_TOTAL_TOO_LONG,
      };
    } else if (
      formData.grossTotal !== undefined &&
      !this.#hasValidMonetaryValue(formData.grossTotal)
    ) {
      errorSummaries.grossTotalInputError = {
        text: TOTAL_CLAIM_ERROR.INVALID_GROSS_TOTAL,
      };
    }

    return errorSummaries;
  }

  #validateGrossTotalIsPresentWhenNetTotalEntered(
    formData: NormalisedTotalClaimCostFormData,
    errorSummaries: Partial<TotalClaimCostError>,
  ): string | undefined {
    if (
      formData.netTotal !== undefined &&
      formData.grossTotal === undefined &&
      errorSummaries.netTotalInputError === undefined
    ) {
      return TOTAL_CLAIM_ERROR.MISSING_GROSS_TOTAL_WHEN_NET_ENTERED;
    }

    return undefined;
  }

  #checkProfitCostMixedVat(
    formData: NormalisedTotalClaimCostFormData,
    claimSubtype: string | undefined,
  ): string | undefined {
    if (
      claimSubtype === "PROFIT_COST" &&
      this.#hasValidMonetaryValue(formData.zeroVatTotal) &&
      this.#hasValidMonetaryValue(formData.netTotal)
    ) {
      return TOTAL_CLAIM_ERROR.PROFIT_COST_MIXED_VAT;
    }
    return undefined;
  }

  #checkNetNotHigherThanGross(
    formData: NormalisedTotalClaimCostFormData,
  ): string | undefined {
    const netTotalValue = this.#parseMonetaryValue(formData.netTotal);
    const grossTotalValue = this.#parseMonetaryValue(formData.grossTotal);

    if (
      this.#hasValidMonetaryValue(formData.netTotal) &&
      this.#hasValidMonetaryValue(formData.grossTotal) &&
      netTotalValue! > grossTotalValue!
    ) {
      return TOTAL_CLAIM_ERROR.NET_TOTAL_HIGHER_THAN_GROSS_TOTAL;
    }
    return undefined;
  }

  #isAllFieldsBlank(formData: NormalisedTotalClaimCostFormData): boolean {
    return (
      formData.zeroVatTotal === undefined &&
      formData.netTotal === undefined &&
      formData.grossTotal === undefined
    );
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

  #hasValidMonetaryValue(inputValue: string | undefined): inputValue is string {
    return inputValue !== undefined && this.#isValidMonetaryValue(inputValue);
  }

  #isValidMonetaryValue(inputValue: string): boolean {
    return VALID_MONETARY_INPUT_REGEX.test(inputValue);
  }

  #parseMonetaryValue(inputValue: string | undefined): number | undefined {
    if (inputValue === undefined) {
      return undefined;
    }

    if (!this.#isValidMonetaryValue(inputValue)) {
      return undefined;
    }

    return this.#roundToTwo(Number(inputValue));
  }

  #roundToTwo(inputValue: number): number {
    return Math.round(inputValue * PENCE_DIVISOR) / PENCE_DIVISOR;
  }
}
