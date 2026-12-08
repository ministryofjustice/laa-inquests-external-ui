import { strict as assert } from "assert";
import { TotalClaimCostValidator } from "#src/adaptors/presenters/claim/TotalClaimCost/TotalClaimCost.validator.js";
import { copy, copyGroup } from "#tests/unit/helpers/copy.js";
import { MAX_MONETARY_INPUT_LENGTH } from "#src/infrastructure/locales/constants.js";

const TOTAL_CLAIM_ERROR = copyGroup("forms.totalClaim.errors");

describe("TotalClaimValidator", () => {
  describe("validateTotalClaim", () => {
    it("returns error when all inputs are empty", () => {
      const validator = new TotalClaimCostValidator();

      const errorSummaries = validator.validateTotalClaimCost(
        {
          "zero-vat-total": "",
          "net-total": "",
          "gross-total": "",
        },
        "EXPERT_COST",
      );

      assert.deepEqual(errorSummaries, {
        zeroVatTotalInputError: {
          text: TOTAL_CLAIM_ERROR.MISSING_TOTAL_CLAIM_COST,
        },
      });
    });

    it("returns shared empty-input error for profit subtype when all inputs are empty", () => {
      const validator = new TotalClaimCostValidator();

      const errorSummaries = validator.validateTotalClaimCost(
        {
          "zero-vat-total": "",
          "net-total": "",
          "gross-total": "",
        },
        "PROFIT_COST",
      );

      assert.deepEqual(errorSummaries, {
        zeroVatTotalInputError: {
          text: TOTAL_CLAIM_ERROR.MISSING_TOTAL_CLAIM_COST,
        },
      });
    });
    it("returns an error when the zero VAT total exceeds 35 characters", () => {
      const validator = new TotalClaimCostValidator();

      const errorSummaries = validator.validateTotalClaimCost({
        "zero-vat-total": "1".repeat(36),
      });

      assert.deepEqual(errorSummaries, {
        zeroVatTotalInputError: {
          text: copy("forms.totalClaim.errors.ZERO_VAT_TOTAL_TOO_LONG", {
            max: MAX_MONETARY_INPUT_LENGTH,
          }),
        },
      });
    });

    it("returns error when zero VAT total is not numeric", () => {
      const validator = new TotalClaimCostValidator();

      const errorSummaries = validator.validateTotalClaimCost({
        "zero-vat-total": "abc",
      });

      assert.deepEqual(errorSummaries, {
        zeroVatTotalInputError: {
          text: TOTAL_CLAIM_ERROR.INVALID_ZERO_VAT_TOTAL,
        },
      });
    });

    it("returns an error when the net total exceeds 35 characters", () => {
      const validator = new TotalClaimCostValidator();

      const errorSummaries = validator.validateTotalClaimCost({
        "net-total": "0".repeat(36),
        "gross-total": "1",
      });

      assert.deepEqual(errorSummaries, {
        netTotalInputError: {
          text: copy("forms.totalClaim.errors.NET_TOTAL_TOO_LONG", {
            max: MAX_MONETARY_INPUT_LENGTH,
          }),
        },
      });
    });

    it("returns error when net total has more than two decimal places", () => {
      const validator = new TotalClaimCostValidator();

      const errorSummaries = validator.validateTotalClaimCost({
        "net-total": "100.123",
      });

      assert.deepEqual(errorSummaries, {
        netTotalInputError: {
          text: TOTAL_CLAIM_ERROR.INVALID_NET_TOTAL,
        },
      });
    });
    it("does not compare totals when the gross total is too long", () => {
      const validator = new TotalClaimCostValidator();

      const errorSummaries = validator.validateTotalClaimCost({
        "net-total": "1",
        "gross-total": "0".repeat(36),
      });

      assert.deepEqual(errorSummaries, {
        grossTotalInputError: {
          text: copy("forms.totalClaim.errors.GROSS_TOTAL_TOO_LONG", {
            max: MAX_MONETARY_INPUT_LENGTH,
          }),
        },
      });
    });

    it("returns an error when the gross total exceeds 35 characters", () => {
      const validator = new TotalClaimCostValidator();

      const errorSummaries = validator.validateTotalClaimCost({
        "net-total": "1",
        "gross-total": "9".repeat(36),
      });

      assert.deepEqual(errorSummaries, {
        grossTotalInputError: {
          text: copy("forms.totalClaim.errors.GROSS_TOTAL_TOO_LONG", {
            max: MAX_MONETARY_INPUT_LENGTH,
          }),
        },
      });
    });

    it("returns error when gross total contains a currency symbol", () => {
      const validator = new TotalClaimCostValidator();

      const errorSummaries = validator.validateTotalClaimCost({
        "gross-total": "£100.00",
      });

      assert.deepEqual(errorSummaries, {
        grossTotalInputError: {
          text: TOTAL_CLAIM_ERROR.INVALID_GROSS_TOTAL,
        },
      });
    });

    it("returns error when net total is entered but gross total is missing", () => {
      const validator = new TotalClaimCostValidator();

      const errorSummaries = validator.validateTotalClaimCost({
        "net-total": "100",
        "gross-total": "",
      });

      assert.deepEqual(errorSummaries, {
        grossTotalInputError: {
          text: TOTAL_CLAIM_ERROR.MISSING_GROSS_TOTAL_WHEN_NET_ENTERED,
        },
      });
    });

    it("returns error on net total field when net total is higher than gross total", () => {
      const validator = new TotalClaimCostValidator();

      const errorSummaries = validator.validateTotalClaimCost({
        "net-total": "100",
        "gross-total": "99.99",
      });

      assert.deepEqual(errorSummaries, {
        netTotalInputError: {
          text: TOTAL_CLAIM_ERROR.NET_TOTAL_HIGHER_THAN_GROSS_TOTAL,
        },
      });
    });

    it("returns error when profit cost claim has both 0% and 20% VAT entered", () => {
      const validator = new TotalClaimCostValidator();

      const errorSummaries = validator.validateTotalClaimCost(
        {
          "zero-vat-total": "150",
          "net-total": "200",
          "gross-total": "440",
        },
        "PROFIT_COST",
      );

      assert.deepEqual(errorSummaries, {
        zeroVatTotalInputError: {
          text: TOTAL_CLAIM_ERROR.PROFIT_COST_MIXED_VAT,
        },
      });
    });

    it("returns empty errors when zero VAT total is entered alone with a valid value", () => {
      const validator = new TotalClaimCostValidator();

      const errorSummaries = validator.validateTotalClaimCost(
        {
          "zero-vat-total": "25.50",
        },
        "EXPERT_COST",
      );

      assert.deepEqual(errorSummaries, {});
    });

    it("returns empty errors for non-profit subtype when values are valid and gross total matches calculation", () => {
      const validator = new TotalClaimCostValidator();

      const errorSummaries = validator.validateTotalClaimCost(
        {
          "zero-vat-total": "100",
          "net-total": "250.25",
          "gross-total": "400.30",
        },
        "EXPERT_COST",
      );

      assert.deepEqual(errorSummaries, {});
    });

    it("trims input values before validating", () => {
      const validator = new TotalClaimCostValidator();

      const errorSummaries = validator.validateTotalClaimCost({
        "zero-vat-total": " 100 ",
        "net-total": " 250.25 ",
        "gross-total": " 400.30 ",
      });

      assert.deepEqual(errorSummaries, {});
    });
  });

  describe("validateFinalBillTotal", () => {
    it("returns an error when the gross amount exceeds 35 characters", () => {
      const validator = new TotalClaimCostValidator();

      const errorSummaries = validator.validateFinalBillTotal({
        "gross-total": "1".repeat(36),
      });

      assert.deepEqual(errorSummaries, {
        grossTotalInputError: {
          text: copy(
            "forms.totalClaim.errors.FINAL_BILL_GROSS_TOTAL_TOO_LONG",
            { max: MAX_MONETARY_INPUT_LENGTH },
          ),
        },
      });
    });

    it("returns an error when the gross amount is missing", () => {
      const validator = new TotalClaimCostValidator();

      const errorSummaries = validator.validateFinalBillTotal({
        "gross-total": "",
      });

      assert.deepEqual(errorSummaries, {
        grossTotalInputError: {
          text: TOTAL_CLAIM_ERROR.MISSING_FINAL_BILL_GROSS_TOTAL,
        },
      });
    });

    it("returns an error when the gross amount is not a number", () => {
      const validator = new TotalClaimCostValidator();

      const errorSummaries = validator.validateFinalBillTotal({
        "gross-total": "abc",
      });

      assert.deepEqual(errorSummaries, {
        grossTotalInputError: {
          text: TOTAL_CLAIM_ERROR.INVALID_FINAL_BILL_GROSS_TOTAL,
        },
      });
    });

    it("returns no errors when the gross amount is 0", () => {
      const validator = new TotalClaimCostValidator();

      const errorSummaries = validator.validateFinalBillTotal({
        "gross-total": "0",
      });

      assert.deepEqual(errorSummaries, {});
    });

    it("returns no errors when the gross amount is greater than 0", () => {
      const validator = new TotalClaimCostValidator();

      const errorSummaries = validator.validateFinalBillTotal({
        "gross-total": "1250.50",
      });

      assert.deepEqual(errorSummaries, {});
    });
  });
});
