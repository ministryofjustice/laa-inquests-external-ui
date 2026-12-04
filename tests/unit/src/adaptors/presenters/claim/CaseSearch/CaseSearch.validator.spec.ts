import { strict as assert } from "assert";
import { CaseSearchValidator } from "#src/adaptors/presenters/claim/CaseSearch/CaseSearch.validator.js";
import { CASE_REFERENCE_MAX_CHARACTER_LENGTH } from "#src/infrastructure/locales/constants.js";
import { copy, copyGroup } from "#tests/unit/helpers/copy.js";

const CASE_SEARCH_ERROR = copyGroup("forms.caseSearch.errors");
const referenceTooLong = (): string =>
  copy("forms.caseSearch.errors.CASE_REFERENCE_EXCEEDS_MAX_CHARACTER_LENGTH", {
    max: CASE_REFERENCE_MAX_CHARACTER_LENGTH,
  });

describe("CaseSearchValidator", () => {
  describe("validateCaseSearch", () => {
    it("returns error when case reference is empty", () => {
      const validator = new CaseSearchValidator();

      const errorSummaries = validator.validateCaseSearch({
        "case-reference": "",
      });

      assert.deepEqual(errorSummaries, {
        caseReferenceInputError: {
          text: CASE_SEARCH_ERROR.MISSING_CASE_REFERENCE,
        },
      });
    });

    it("returns empty error object when case reference is provided", () => {
      const validator = new CaseSearchValidator();

      const errorSummaries = validator.validateCaseSearch({
        "case-reference": "ABC-12345",
      });

      assert.deepEqual(errorSummaries, {});
    });

    it("returns error when case reference is only whitespace", () => {
      const validator = new CaseSearchValidator();

      const errorSummaries = validator.validateCaseSearch({
        "case-reference": "   ",
      });

      assert.deepEqual(errorSummaries, {
        caseReferenceInputError: {
          text: CASE_SEARCH_ERROR.MISSING_CASE_REFERENCE,
        },
      });
    });

    it("accepts references that are not in the usual format so a typo shows no results", () => {
      const validator = new CaseSearchValidator();

      ["inq abc 123!?#", "Zoë-1", "a".repeat(50)].forEach((value) => {
        assert.deepEqual(
          validator.validateCaseSearch({ "case-reference": value }),
          {},
          JSON.stringify(value),
        );
      });
    });

    it("returns error when case reference exceeds 50 characters", () => {
      const validator = new CaseSearchValidator();

      const errorSummaries = validator.validateCaseSearch({
        "case-reference": "a".repeat(51),
      });

      assert.deepEqual(errorSummaries, {
        caseReferenceInputError: {
          text: referenceTooLong(),
        },
      });
    });

    it("counts the value as sent to the API, so padding past 50 characters is rejected", () => {
      const validator = new CaseSearchValidator();

      const errorSummaries = validator.validateCaseSearch({
        "case-reference": `${"a".repeat(50)} `,
      });

      assert.deepEqual(errorSummaries, {
        caseReferenceInputError: {
          text: referenceTooLong(),
        },
      });
    });

    [
      ["INQ\n1", "a newline"],
      ["INQ\t1", "a tab"],
      ["INQ\u00001", "a null byte"],
      ["INQ\u200b1", "a zero-width character"],
      ["\u202eINQ1", "a right-to-left override"],
    ].forEach(([value, reason]) => {
      it(`returns error when case reference contains ${reason}`, () => {
        const validator = new CaseSearchValidator();

        const errorSummaries = validator.validateCaseSearch({
          "case-reference": value,
        });

        assert.deepEqual(errorSummaries, {
          caseReferenceInputError: {
            text: CASE_SEARCH_ERROR.CASE_REFERENCE_INVALID_CHARACTERS,
          },
        });
      });
    });
  });
});
