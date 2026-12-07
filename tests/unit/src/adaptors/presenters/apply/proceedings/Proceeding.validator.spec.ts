import { ProceedingValidator } from "#src/adaptors/presenters/apply/Proceeding/Proceeding.validator.js";
import en from "#src/infrastructure/locales/en.json" with { type: "json" };
import { assert } from "chai";

describe("ProceedingValidator", () => {
  describe("validateProceedingInput", () => {
    it("returns expected error message when no proceeding is selected", () => {
      const formValidator = new ProceedingValidator();
      const formBody = {
        _csrf: "abcdefg",
      };
      const errorSummaries = formValidator.validateProceedingInput(formBody);
      assert.deepEqual(errorSummaries, {
        noProceedingSelected: {
          text: en.forms.proceedings.errors.NO_PROCEEDING_SPECIFIED,
        },
      });
    });
  });
});
