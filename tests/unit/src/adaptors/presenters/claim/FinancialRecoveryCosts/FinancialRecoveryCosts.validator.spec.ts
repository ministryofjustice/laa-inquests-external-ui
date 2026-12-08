import { strict as assert } from "assert";
import { FinancialRecoveryCostsValidator } from "#src/adaptors/presenters/claim/FinancialRecoveryCosts/FinancialRecoveryCosts.validator.js";
import { copy, copyGroup } from "#tests/unit/helpers/copy.js";
import { MAX_MONETARY_INPUT_LENGTH } from "#src/infrastructure/locales/constants.js";

const FINANCIAL_RECOVERY_COSTS_ERROR = copyGroup(
  "forms.financialRecoveryCosts.errors",
);

describe("FinancialRecoveryCosts validator", () => {
  describe("validateFinancialRecoveryCosts", () => {
    it("returns no errors when all four fields are blank", () => {
      const validator = new FinancialRecoveryCostsValidator();

      const errors = validator.validateFinancialRecoveryCosts({});

      assert.deepEqual(errors, {});
    });

    it("returns no errors when only some fields are provided and valid", () => {
      const validator = new FinancialRecoveryCostsValidator();

      const errors = validator.validateFinancialRecoveryCosts({
        costs: "100",
        damages: "200",
        interest: "300",
      });

      assert.deepEqual(errors, {});
    });

    it("returns an error when previous pre-certificate costs exceed 35 characters", () => {
      const validator = new FinancialRecoveryCostsValidator();

      const errors = validator.validateFinancialRecoveryCosts({
        "previous-pre-certificate-costs": "1".repeat(36),
      });

      assert.deepEqual(errors, {
        previousPreCertificateCostsInputError: {
          text: copy(
            "forms.financialRecoveryCosts.errors.PREVIOUS_PRE_CERTIFICATE_COSTS_TOO_LONG",
            { max: MAX_MONETARY_INPUT_LENGTH },
          ),
        },
      });
    });

    it("returns an error when interest exceeds 35 characters", () => {
      const validator = new FinancialRecoveryCostsValidator();

      const errors = validator.validateFinancialRecoveryCosts({
        interest: "1".repeat(36),
      });

      assert.deepEqual(errors, {
        interestInputError: {
          text: copy("forms.financialRecoveryCosts.errors.INTEREST_TOO_LONG", {
            max: MAX_MONETARY_INPUT_LENGTH,
          }),
        },
      });
    });

    it("returns an error when damages exceed 35 characters", () => {
      const validator = new FinancialRecoveryCostsValidator();

      const errors = validator.validateFinancialRecoveryCosts({
        damages: "1".repeat(36),
      });

      assert.deepEqual(errors, {
        damagesInputError: {
          text: copy("forms.financialRecoveryCosts.errors.DAMAGES_TOO_LONG", {
            max: MAX_MONETARY_INPUT_LENGTH,
          }),
        },
      });
    });

    it("returns an error when recovery costs exceed 35 characters", () => {
      const validator = new FinancialRecoveryCostsValidator();

      const errors = validator.validateFinancialRecoveryCosts({
        costs: "1".repeat(36),
      });

      assert.deepEqual(errors, {
        costsInputError: {
          text: copy("forms.financialRecoveryCosts.errors.COSTS_TOO_LONG", {
            max: MAX_MONETARY_INPUT_LENGTH,
          }),
        },
      });
    });

    it("returns invalid format errors for all four fields", () => {
      const validator = new FinancialRecoveryCostsValidator();

      const errors = validator.validateFinancialRecoveryCosts({
        costs: "abc",
        damages: "abc",
        interest: "abc",
        "previous-pre-certificate-costs": "abc",
      });

      assert.deepEqual(errors, {
        costsInputError: {
          text: FINANCIAL_RECOVERY_COSTS_ERROR.INVALID_COSTS,
        },
        damagesInputError: {
          text: FINANCIAL_RECOVERY_COSTS_ERROR.INVALID_DAMAGES,
        },
        interestInputError: {
          text: FINANCIAL_RECOVERY_COSTS_ERROR.INVALID_INTEREST,
        },
        previousPreCertificateCostsInputError: {
          text: FINANCIAL_RECOVERY_COSTS_ERROR.INVALID_PREVIOUS_PRE_CERTIFICATE_COSTS,
        },
      });
    });

    it("returns no errors when all four fields are valid amounts", () => {
      const validator = new FinancialRecoveryCostsValidator();

      const errors = validator.validateFinancialRecoveryCosts({
        costs: "100",
        damages: "200.50",
        interest: "300",
        "previous-pre-certificate-costs": "400",
      });

      assert.deepEqual(errors, {});
    });
  });
});
