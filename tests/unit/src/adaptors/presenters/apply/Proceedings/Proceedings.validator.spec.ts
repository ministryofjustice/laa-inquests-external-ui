import { ProceedingsValidator } from "#src/adaptors/presenters/apply/Proceedings/Proceedings.validator.js";
import en from "#src/infrastructure/locales/en.json" with { type: "json" };
import { assert } from "chai";

describe("ProceedingsValidator", () => {
  describe("validateProceedingInput", () => {
    it("returns expected error message when no proceeding is selected", () => {
      const formValidator = new ProceedingsValidator();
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
