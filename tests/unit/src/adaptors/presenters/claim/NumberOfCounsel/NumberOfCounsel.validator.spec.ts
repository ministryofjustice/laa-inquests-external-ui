import { strict as assert } from "assert";
import { NumberOfCounselValidator } from "#src/adaptors/presenters/claim/NumberOfCounsel/NumberOfCounsel.validator.js";
import { copyGroup } from "#tests/unit/helpers/copy.js";

const NUMBER_OF_COUNSEL_ERROR = copyGroup("forms.numberOfCounsel.errors");

describe("NumberOfCounselValidator", () => {
  describe("validateNumberOfCounsel", () => {
    it("returns error when no number of counsel is selected", () => {
      const validator = new NumberOfCounselValidator();

      const errorSummaries = validator.validateNumberOfCounsel({});

      assert.deepEqual(errorSummaries, {
        numberOfCounselInputError: {
          text: NUMBER_OF_COUNSEL_ERROR.MISSING_NUMBER_OF_COUNSEL,
        },
      });
    });

    it("returns empty error object when a number of counsel is selected", () => {
      const validator = new NumberOfCounselValidator();

      const errorSummaries = validator.validateNumberOfCounsel({
        "number-of-counsel": "2",
      });

      assert.deepEqual(errorSummaries, {});
    });

    it("returns empty error object when zero counsel is selected", () => {
      const validator = new NumberOfCounselValidator();

      const errorSummaries = validator.validateNumberOfCounsel({
        "number-of-counsel": "0",
      });

      assert.deepEqual(errorSummaries, {});
    });
  });
});
