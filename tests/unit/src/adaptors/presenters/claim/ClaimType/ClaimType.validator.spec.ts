import { strict as assert } from "assert";
import { ClaimTypeValidator } from "#src/adaptors/presenters/claim/ClaimType/ClaimType.validator.js";
import { copyGroup } from "#tests/unit/helpers/copy.js";

const CLAIM_TYPE_ERROR = copyGroup("forms.claimType.errors");

describe("ClaimTypeValidator", () => {
  describe("validateClaimType", () => {
    it("returns error when no claim type is selected", () => {
      const validator = new ClaimTypeValidator();

      const errorSummaries = validator.validateClaimType({});

      assert.deepEqual(errorSummaries, {
        claimTypeInputError: {
          text: CLAIM_TYPE_ERROR.MISSING_CLAIM_TYPE,
        },
      });
    });

    it("returns empty error object when a claim type is selected", () => {
      const validator = new ClaimTypeValidator();

      const errorSummaries = validator.validateClaimType({
        "claim-type": "PAYMENT_ON_ACCOUNT",
      });

      assert.deepEqual(errorSummaries, {});
    });
  });

  describe("validateClaimSubtype", () => {
    it("returns error when no claim subtype is selected", () => {
      const validator = new ClaimTypeValidator();

      const errorSummaries = validator.validateClaimSubtype({});

      assert.deepEqual(errorSummaries, {
        claimSubtypeInputError: {
          text: CLAIM_TYPE_ERROR.MISSING_CLAIM_SUBTYPE,
        },
      });
    });

    it("returns empty error object when a claim subtype is selected", () => {
      const validator = new ClaimTypeValidator();

      const errorSummaries = validator.validateClaimSubtype({
        "claim-subtype": "PROFIT_COST",
      });

      assert.deepEqual(errorSummaries, {});
    });
  });
});
