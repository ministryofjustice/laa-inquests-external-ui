import { DeceasedDetailsValidator } from "#src/adaptors/presenters/apply/DeceasedDetails/DeceasedDetails.validator.js";
import { DeceasedDetailsFormData } from "#src/adaptors/presenters/apply/models/form.types.js";
import {
  DECEASED_CORONER_REFERENCE_MAX_CHARACTER_LENGTH,
  DECEASED_FURTHER_INFORMATION_MAX_CHARACTER_LENGTH,
  DECEASED_FURTHER_INFORMATION_MIN_CHARACTER_LENGTH,
  DECEASED_RELATIONSHIP_MIN_CHARACTER_LENGTH,
  DECEASED_RELATIONSHIP_MAX_CHARACTER_LENGTH,
  MAX_CHARACTER_LENGTH,
} from "#src/infrastructure/locales/constants.js";
import en from "#src/infrastructure/locales/en.json" with { type: "json" };
import { copy } from "#tests/unit/helpers/copy.js";
import assert from "assert";

const limited = (code: string, limits: Record<string, number>): string =>
  copy(`forms.deceasedDetails.errors.${code}`, limits);

// Messages that state a limit are interpolated; the rest are read as written in en.json
const DECEASED_DETAILS_ERROR = {
  ...en.forms.deceasedDetails.errors,
  FIRST_NAME_EXCEEDS_MAX_CHARACTER_LENGTH: limited(
    "FIRST_NAME_EXCEEDS_MAX_CHARACTER_LENGTH",
    { max: MAX_CHARACTER_LENGTH },
  ),
  LAST_NAME_EXCEEDS_MAX_CHARACTER_LENGTH: limited(
    "LAST_NAME_EXCEEDS_MAX_CHARACTER_LENGTH",
    { max: MAX_CHARACTER_LENGTH },
  ),
  RELATIONSHIP_EXCEEDS_MAX_CHARACTER_LENGTH: limited(
    "RELATIONSHIP_EXCEEDS_MAX_CHARACTER_LENGTH",
    {
      min: DECEASED_RELATIONSHIP_MIN_CHARACTER_LENGTH,
      max: DECEASED_RELATIONSHIP_MAX_CHARACTER_LENGTH,
    },
  ),
  CORONER_REFERENCE_EXCEEDS_MAX_CHARACTER_LENGTH: limited(
    "CORONER_REFERENCE_EXCEEDS_MAX_CHARACTER_LENGTH",
    { max: DECEASED_CORONER_REFERENCE_MAX_CHARACTER_LENGTH },
  ),
  FURTHER_INFORMATION_MIN_MAX: limited("FURTHER_INFORMATION_MIN_MAX", {
    min: DECEASED_FURTHER_INFORMATION_MIN_CHARACTER_LENGTH,
    max: DECEASED_FURTHER_INFORMATION_MAX_CHARACTER_LENGTH,
  }),
};

describe("DeceasedDetails.validator", () => {
  const formValidator = new DeceasedDetailsValidator();

  type DateValidationTestCase = {
    testCase: string;
    date: string;
    expectedError: string;
  };

  type DateValidationErrorSummary = Partial<Record<string, { text: string }>>;

  const buildDateFormBody = (
    date: string,
    dayField: keyof DeceasedDetailsFormData,
    monthField: keyof DeceasedDetailsFormData,
    yearField: keyof DeceasedDetailsFormData,
  ): Partial<DeceasedDetailsFormData> => {
    const [day, month, year] = date.split("/");

    return {
      _csrf: "abcdefg",
      [dayField]: day,
      [monthField]: month,
      [yearField]: year,
    } as Partial<DeceasedDetailsFormData>;
  };

  const runDateValidationTestCases = ({
    testCases,
    dayField,
    monthField,
    yearField,
    errorField,
    validateDate,
  }: {
    testCases: DateValidationTestCase[];
    dayField: keyof DeceasedDetailsFormData;
    monthField: keyof DeceasedDetailsFormData;
    yearField: keyof DeceasedDetailsFormData;
    errorField: string;
    validateDate: (
      formBody: Partial<DeceasedDetailsFormData>,
    ) => DateValidationErrorSummary;
  }) => {
    testCases.forEach(({ testCase, date, expectedError }) => {
      it(`should set error message to: "${expectedError}" when: ${testCase}`, () => {
        const formBody = buildDateFormBody(
          date,
          dayField,
          monthField,
          yearField,
        );

        const errorSummaries = validateDate(formBody);

        assert.deepEqual(errorSummaries, {
          [errorField]: {
            text: expectedError,
          },
        });
      });
    });
  };

  describe("validate names", () => {
    it("Adds error when first name is empty", () => {
      const body = {
        "deceased-first-name": "",
        "deceased-last-name": "Test",
      };
      const errorSummaries = formValidator.validateName(body);
      assert.deepEqual(errorSummaries, {
        firstNameInputError: {
          text: DECEASED_DETAILS_ERROR.MISSING_FIRST_NAME,
        },
      });
    });

    it("Adds error when last name is empty", () => {
      const body = {
        "deceased-first-name": "Test",
        "deceased-last-name": "",
      };
      const errorSummaries = formValidator.validateName(body);
      assert.deepEqual(errorSummaries, {
        lastNameInputError: {
          text: DECEASED_DETAILS_ERROR.MISSING_LAST_NAME,
        },
      });
    });

    it("Adds error when first name is over 100 characters", () => {
      const body = {
        "deceased-first-name": "a".repeat(101),
        "deceased-last-name": "Test",
      };
      const errorSummaries = formValidator.validateName(body);
      assert.deepEqual(errorSummaries, {
        firstNameInputError: {
          text: DECEASED_DETAILS_ERROR.FIRST_NAME_EXCEEDS_MAX_CHARACTER_LENGTH,
        },
      });
    });

    it("Adds error when last name is over 100 characters", () => {
      const body = {
        "deceased-first-name": "Test",
        "deceased-last-name": "a".repeat(101),
      };
      const errorSummaries = formValidator.validateName(body);
      assert.deepEqual(errorSummaries, {
        lastNameInputError: {
          text: DECEASED_DETAILS_ERROR.LAST_NAME_EXCEEDS_MAX_CHARACTER_LENGTH,
        },
      });
    });

    [
      ["=cmd", "a formula prefix"],
      ["Smith1", "a digit"],
      ["<b>Smith</b>", "angle brackets"],
      ["Jane\nDoe", "a newline"],
    ].forEach(([value, reason]) => {
      it(`Adds errors when first and last name contain ${reason}`, () => {
        const errorSummaries = formValidator.validateName({
          "deceased-first-name": value,
          "deceased-last-name": value,
        });
        assert.deepEqual(errorSummaries, {
          firstNameInputError: {
            text: DECEASED_DETAILS_ERROR.FIRST_NAME_INVALID_CHARACTERS,
          },
          lastNameInputError: {
            text: DECEASED_DETAILS_ERROR.LAST_NAME_INVALID_CHARACTERS,
          },
        });
      });
    });

    it("Adds missing errors when first and last name are only whitespace", () => {
      const errorSummaries = formValidator.validateName({
        "deceased-first-name": "  ",
        "deceased-last-name": "\t",
      });
      assert.deepEqual(errorSummaries, {
        firstNameInputError: {
          text: DECEASED_DETAILS_ERROR.MISSING_FIRST_NAME,
        },
        lastNameInputError: { text: DECEASED_DETAILS_ERROR.MISSING_LAST_NAME },
      });
    });

    [
      "O'Brien",
      "O\u2019Donald",
      "Smith-Jones",
      "Zoë",
      "Jose\u0301",
      "李明",
    ].forEach((value) => {
      it(`Accepts the name ${JSON.stringify(value)}`, () => {
        const errorSummaries = formValidator.validateName({
          "deceased-first-name": value,
          "deceased-last-name": ` ${value} `,
        });
        assert.deepEqual(errorSummaries, {});
      });
    });

    it("Accepts names of exactly 100 characters", () => {
      const errorSummaries = formValidator.validateName({
        "deceased-first-name": "a".repeat(100),
        "deceased-last-name": "b".repeat(100),
      });
      assert.deepEqual(errorSummaries, {});
    });
  });

  describe("validateDeceasedDateOfDeath", () => {
    const testCases = [
      {
        testCase: "day of death not provided",
        date: "/02/1990",
        expectedError: DECEASED_DETAILS_ERROR.MISSING_DATE_OF_DEATH_INPUT,
      },
      {
        testCase: "month of death not provided",
        date: "1//1990",
        expectedError: DECEASED_DETAILS_ERROR.MISSING_DATE_OF_DEATH_INPUT,
      },
      {
        testCase: "month of death not provided",
        date: "1//1990",
        expectedError: DECEASED_DETAILS_ERROR.MISSING_DATE_OF_DEATH_INPUT,
      },
      {
        testCase: "year of death not provided",
        date: "1/1/",
        expectedError: DECEASED_DETAILS_ERROR.MISSING_DATE_OF_DEATH_INPUT,
      },
      {
        testCase: "date is non-numeric",
        date: "abc/abc/abc",
        expectedError: DECEASED_DETAILS_ERROR.NON_NUMERIC_DATE_OF_DEATH,
      },
      {
        testCase: "date contains a decimal",
        date: "1.5/1/1990",
        expectedError: DECEASED_DETAILS_ERROR.NOT_WHOLE_NUMBER_DATE_OF_DEATH,
      },
      {
        testCase: "year is not 4 digits",
        date: "1/1/100",
        expectedError: DECEASED_DETAILS_ERROR.INVALID_YEAR_OF_DEATH,
      },
      {
        testCase: "date is in year 3000",
        date: "1/1/3000",
        expectedError: DECEASED_DETAILS_ERROR.FUTURE_DATE_OF_DEATH,
      },
      {
        testCase: "day is 32",
        date: "32/1/2000",
        expectedError: DECEASED_DETAILS_ERROR.INVALID_DATE_OF_DEATH,
      },
      {
        testCase: "day is 0",
        date: "0/1/2000",
        expectedError: DECEASED_DETAILS_ERROR.INVALID_DATE_OF_DEATH,
      },
      {
        testCase: "month is 0",
        date: "1/0/2000",
        expectedError: DECEASED_DETAILS_ERROR.INVALID_DATE_OF_DEATH,
      },
      {
        testCase: "month is 13",
        date: "1/13/2000",
        expectedError: DECEASED_DETAILS_ERROR.INVALID_DATE_OF_DEATH,
      },
      {
        testCase: "year is 0",
        date: "1/13/0",
        expectedError: DECEASED_DETAILS_ERROR.INVALID_DATE_OF_DEATH,
      },
    ] satisfies DateValidationTestCase[];

    runDateValidationTestCases({
      testCases,
      dayField: "deceased-date-of-death-day",
      monthField: "deceased-date-of-death-month",
      yearField: "deceased-date-of-death-year",
      errorField: "dateOfDeathInputError",
      validateDate: (formBody) =>
        formValidator.validateDeceasedDateOfDeath(formBody),
    });

    it("should not return an error for valid date with single-digit day and month", () => {
      const formBody = buildDateFormBody(
        "1/6/2020",
        "deceased-date-of-death-day",
        "deceased-date-of-death-month",
        "deceased-date-of-death-year",
      );
      const errorSummaries =
        formValidator.validateDeceasedDateOfDeath(formBody);
      assert.deepEqual(errorSummaries, {});
    });
  });

  describe("validateDeceasedDateOfBirth", () => {
    const testCases = [
      {
        testCase: "day of birth not provided",
        date: "/02/1990",
        expectedError: DECEASED_DETAILS_ERROR.MISSING_DATE_OF_BIRTH_INPUT,
      },
      {
        testCase: "month of birth not provided",
        date: "1//1990",
        expectedError: DECEASED_DETAILS_ERROR.MISSING_DATE_OF_BIRTH_INPUT,
      },
      {
        testCase: "year of birth not provided",
        date: "1/1/",
        expectedError: DECEASED_DETAILS_ERROR.MISSING_DATE_OF_BIRTH_INPUT,
      },
      {
        testCase: "date is non-numeric",
        date: "abc/abc/abc",
        expectedError: DECEASED_DETAILS_ERROR.NON_NUMERIC_DATE_OF_BIRTH,
      },
      {
        testCase: "date contains a decimal",
        date: "1.5/1/1990",
        expectedError: DECEASED_DETAILS_ERROR.NOT_WHOLE_NUMBER_DATE_OF_BIRTH,
      },
      {
        testCase: "year is not 4 digits",
        date: "1/1/100",
        expectedError: DECEASED_DETAILS_ERROR.INVALID_YEAR_OF_BIRTH,
      },
      {
        testCase: "date is in year 3000",
        date: "1/1/3000",
        expectedError: DECEASED_DETAILS_ERROR.FUTURE_DATE_OF_BIRTH,
      },
      {
        testCase: "day is 32",
        date: "32/1/2000",
        expectedError: DECEASED_DETAILS_ERROR.INVALID_DATE_OF_BIRTH,
      },
      {
        testCase: "day is 0",
        date: "0/1/2000",
        expectedError: DECEASED_DETAILS_ERROR.INVALID_DATE_OF_BIRTH,
      },
      {
        testCase: "month is 0",
        date: "1/0/2000",
        expectedError: DECEASED_DETAILS_ERROR.INVALID_DATE_OF_BIRTH,
      },
      {
        testCase: "month is 13",
        date: "1/13/2000",
        expectedError: DECEASED_DETAILS_ERROR.INVALID_DATE_OF_BIRTH,
      },
      {
        testCase: "year is 0",
        date: "1/13/0",
        expectedError: DECEASED_DETAILS_ERROR.INVALID_DATE_OF_BIRTH,
      },
    ] satisfies DateValidationTestCase[];

    runDateValidationTestCases({
      testCases,
      dayField: "deceased-date-of-birth-day",
      monthField: "deceased-date-of-birth-month",
      yearField: "deceased-date-of-birth-year",
      errorField: "dateOfBirthInputError",
      validateDate: (formBody) =>
        formValidator.validateDeceasedDateOfBirth(formBody),
    });

    it("should not return an error for valid date with single-digit day and month", () => {
      const formBody = buildDateFormBody(
        "1/6/1990",
        "deceased-date-of-birth-day",
        "deceased-date-of-birth-month",
        "deceased-date-of-birth-year",
      );
      const errorSummaries =
        formValidator.validateDeceasedDateOfBirth(formBody);
      assert.deepEqual(errorSummaries, {});
    });
  });

  describe("cross-date validation", () => {
    const buildDatePart = (date: string) => {
      const [day, month, year] = date.split("/");
      return { day, month, year };
    };

    describe("validateDeceasedDateOfBirth against date of death", () => {
      it("returns an error when date of birth is after date of death", () => {
        const formBody = buildDateFormBody(
          "2/1/2000",
          "deceased-date-of-birth-day",
          "deceased-date-of-birth-month",
          "deceased-date-of-birth-year",
        );

        const errorSummaries = formValidator.validateDeceasedDateOfBirth(
          formBody,
          buildDatePart("1/1/2000"),
        );

        assert.deepEqual(errorSummaries, {
          dateOfBirthInputError: {
            text: DECEASED_DETAILS_ERROR.DATE_OF_BIRTH_AFTER_DATE_OF_DEATH,
          },
        });
      });

      it("returns no error when date of birth equals date of death", () => {
        const formBody = buildDateFormBody(
          "1/1/2000",
          "deceased-date-of-birth-day",
          "deceased-date-of-birth-month",
          "deceased-date-of-birth-year",
        );

        const errorSummaries = formValidator.validateDeceasedDateOfBirth(
          formBody,
          buildDatePart("1/1/2000"),
        );

        assert.deepEqual(errorSummaries, {});
      });

      it("returns no error when date of birth is before date of death", () => {
        const formBody = buildDateFormBody(
          "1/1/1990",
          "deceased-date-of-birth-day",
          "deceased-date-of-birth-month",
          "deceased-date-of-birth-year",
        );

        const errorSummaries = formValidator.validateDeceasedDateOfBirth(
          formBody,
          buildDatePart("1/1/2000"),
        );

        assert.deepEqual(errorSummaries, {});
      });

      it("returns the format error and skips the cross-date check when date of birth is invalid", () => {
        const formBody = buildDateFormBody(
          "32/1/2000",
          "deceased-date-of-birth-day",
          "deceased-date-of-birth-month",
          "deceased-date-of-birth-year",
        );

        const errorSummaries = formValidator.validateDeceasedDateOfBirth(
          formBody,
          buildDatePart("1/1/1990"),
        );

        assert.deepEqual(errorSummaries, {
          dateOfBirthInputError: {
            text: DECEASED_DETAILS_ERROR.INVALID_DATE_OF_BIRTH,
          },
        });
      });

      it("returns no cross-date error when date of death is not a valid date", () => {
        const formBody = buildDateFormBody(
          "2/1/2000",
          "deceased-date-of-birth-day",
          "deceased-date-of-birth-month",
          "deceased-date-of-birth-year",
        );

        const errorSummaries = formValidator.validateDeceasedDateOfBirth(
          formBody,
          buildDatePart("//"),
        );

        assert.deepEqual(errorSummaries, {});
      });
    });

    describe("validateDeceasedDateOfDeath against date of birth", () => {
      it("returns an error when date of death is before date of birth", () => {
        const formBody = buildDateFormBody(
          "1/1/1990",
          "deceased-date-of-death-day",
          "deceased-date-of-death-month",
          "deceased-date-of-death-year",
        );

        const errorSummaries = formValidator.validateDeceasedDateOfDeath(
          formBody,
          buildDatePart("2/1/1990"),
        );

        assert.deepEqual(errorSummaries, {
          dateOfDeathInputError: {
            text: DECEASED_DETAILS_ERROR.DATE_OF_DEATH_BEFORE_DATE_OF_BIRTH,
          },
        });
      });

      it("returns no error when date of death equals date of birth", () => {
        const formBody = buildDateFormBody(
          "1/1/1990",
          "deceased-date-of-death-day",
          "deceased-date-of-death-month",
          "deceased-date-of-death-year",
        );

        const errorSummaries = formValidator.validateDeceasedDateOfDeath(
          formBody,
          buildDatePart("1/1/1990"),
        );

        assert.deepEqual(errorSummaries, {});
      });

      it("returns no error when date of death is after date of birth", () => {
        const formBody = buildDateFormBody(
          "1/1/2000",
          "deceased-date-of-death-day",
          "deceased-date-of-death-month",
          "deceased-date-of-death-year",
        );

        const errorSummaries = formValidator.validateDeceasedDateOfDeath(
          formBody,
          buildDatePart("1/1/1990"),
        );

        assert.deepEqual(errorSummaries, {});
      });

      it("returns the format error and skips the cross-date check when date of death is invalid", () => {
        const formBody = buildDateFormBody(
          "32/1/1990",
          "deceased-date-of-death-day",
          "deceased-date-of-death-month",
          "deceased-date-of-death-year",
        );

        const errorSummaries = formValidator.validateDeceasedDateOfDeath(
          formBody,
          buildDatePart("1/1/2000"),
        );

        assert.deepEqual(errorSummaries, {
          dateOfDeathInputError: {
            text: DECEASED_DETAILS_ERROR.INVALID_DATE_OF_DEATH,
          },
        });
      });

      it("returns no cross-date error when date of birth is not a valid date", () => {
        const formBody = buildDateFormBody(
          "1/1/1990",
          "deceased-date-of-death-day",
          "deceased-date-of-death-month",
          "deceased-date-of-death-year",
        );

        const errorSummaries = formValidator.validateDeceasedDateOfDeath(
          formBody,
          buildDatePart("//"),
        );

        assert.deepEqual(errorSummaries, {});
      });
    });
  });

  describe("validateClientRelationship", () => {
    it("returns an error when no radio option is selected", () => {
      const errorSummaries = formValidator.validateClientRelationship({
        _csrf: "abcdefg",
        "deceased-client-relationship": "",
      });

      assert.deepEqual(errorSummaries, {
        hasClientRelationshipInputError: {
          text: DECEASED_DETAILS_ERROR.RELATIONSHIP_SELECTION_REQUIRED,
        },
      });
    });

    it("returns no error when no is selected", () => {
      const errorSummaries = formValidator.validateClientRelationship({
        _csrf: "abcdefg",
        "deceased-has-client-relationship": "false",
      });

      assert.deepEqual(errorSummaries, {});
    });

    it("returns an error when yes is selected but no relationship is provided", () => {
      const errorSummaries = formValidator.validateClientRelationship({
        _csrf: "abcdefg",
        "deceased-has-client-relationship": "true",
        "deceased-client-relationship": "",
      });

      assert.deepEqual(errorSummaries, {
        clientRelationshipInputError: {
          text: DECEASED_DETAILS_ERROR.MISSING_RELATIONSHIP,
        },
      });
    });

    it("returns an error when relationship exceeds 70 characters", () => {
      const errorSummaries = formValidator.validateClientRelationship({
        _csrf: "abcdefg",
        "deceased-has-client-relationship": "true",
        "deceased-client-relationship": "a".repeat(71),
      });

      assert.deepEqual(errorSummaries, {
        clientRelationshipInputError: {
          text: DECEASED_DETAILS_ERROR.RELATIONSHIP_EXCEEDS_MAX_CHARACTER_LENGTH,
        },
      });
    });

    [
      ["=cmd", "a formula prefix"],
      ["Husband/Wife", "a slash"],
      ["Son (adopted)", "brackets"],
      ["<b>Spouse</b>", "angle brackets"],
      ["Aunt2", "a digit"],
      ["Step\nfather", "a newline"],
    ].forEach(([value, reason]) => {
      it(`returns an error when relationship contains ${reason}`, () => {
        const errorSummaries = formValidator.validateClientRelationship({
          _csrf: "abcdefg",
          "deceased-has-client-relationship": "true",
          "deceased-client-relationship": value,
        });

        assert.deepEqual(errorSummaries, {
          clientRelationshipInputError: {
            text: DECEASED_DETAILS_ERROR.RELATIONSHIP_INVALID_CHARACTERS,
          },
        });
      });
    });

    it("returns a missing error when relationship is only whitespace", () => {
      const errorSummaries = formValidator.validateClientRelationship({
        _csrf: "abcdefg",
        "deceased-has-client-relationship": "true",
        "deceased-client-relationship": "   ",
      });

      assert.deepEqual(errorSummaries, {
        clientRelationshipInputError: {
          text: DECEASED_DETAILS_ERROR.MISSING_RELATIONSHIP,
        },
      });
    });

    [
      "Spouse",
      "Mother-in-law",
      "Partner's brother",
      "Child\u2019s guardian",
    ].forEach((value) => {
      it(`returns no error for the relationship ${JSON.stringify(value)}`, () => {
        const errorSummaries = formValidator.validateClientRelationship({
          _csrf: "abcdefg",
          "deceased-has-client-relationship": "true",
          "deceased-client-relationship": ` ${value} `,
        });

        assert.deepEqual(errorSummaries, {});
      });
    });

    it("returns no error when relationship is exactly 70 characters", () => {
      const errorSummaries = formValidator.validateClientRelationship({
        _csrf: "abcdefg",
        "deceased-has-client-relationship": "true",
        "deceased-client-relationship": "a".repeat(70),
      });

      assert.deepEqual(errorSummaries, {});
    });

    it("ignores the relationship text when no is selected", () => {
      const errorSummaries = formValidator.validateClientRelationship({
        _csrf: "abcdefg",
        "deceased-has-client-relationship": "false",
        "deceased-client-relationship": "=cmd",
      });

      assert.deepEqual(errorSummaries, {});
    });
  });

  describe("validateCoronerReference", () => {
    it("returns no error when coroner reference is empty", () => {
      const errorSummaries = formValidator.validateCoronerReference({
        _csrf: "abcdefg",
        "deceased-coroner-reference": "",
      });

      assert.deepEqual(errorSummaries, {});
    });

    it("returns an error when coroner reference exceeds 50 characters", () => {
      const errorSummaries = formValidator.validateCoronerReference({
        _csrf: "abcdefg",
        "deceased-coroner-reference": "a".repeat(51),
      });

      assert.deepEqual(errorSummaries, {
        coronerReferenceInputError: {
          text: DECEASED_DETAILS_ERROR.CORONER_REFERENCE_EXCEEDS_MAX_CHARACTER_LENGTH,
        },
      });
    });

    [
      ["=cmd", "a formula prefix"],
      ["-COR-1", "a leading hyphen"],
      [".COR-1", "a leading full stop"],
      ["COR_1", "an underscore"],
      ["COR;1", "a semicolon"],
      ["<script>alert(1)</script>", "angle brackets"],
      ["COR\n1", "a newline"],
      ["CÖR-1", "an accented letter"],
      ["\u017F1", "a long s"],
    ].forEach(([value, reason]) => {
      it(`returns an error when coroner reference contains ${reason}`, () => {
        const errorSummaries = formValidator.validateCoronerReference({
          _csrf: "abcdefg",
          "deceased-coroner-reference": value,
        });

        assert.deepEqual(errorSummaries, {
          coronerReferenceInputError: {
            text: DECEASED_DETAILS_ERROR.CORONER_REFERENCE_INVALID_CHARACTERS,
          },
        });
      });
    });

    [
      "COR-2025-001",
      "2025/123",
      "AB 12.34",
      "a",
      "  COR-1  ",
      "a".repeat(50),
    ].forEach((value) => {
      it(`returns no error for the coroner reference ${JSON.stringify(value)}`, () => {
        const errorSummaries = formValidator.validateCoronerReference({
          _csrf: "abcdefg",
          "deceased-coroner-reference": value,
        });

        assert.deepEqual(errorSummaries, {});
      });
    });
  });

  describe("validateFurtherInformation", () => {
    it("returns an error when no option is selected", () => {
      const errorSummaries = formValidator.validateFurtherInformation({
        _csrf: "abcdefg",
      });

      assert.deepEqual(errorSummaries, {
        hasFurtherInformationInputError: {
          text: DECEASED_DETAILS_ERROR.FURTHER_INFORMATION_SELECTION_REQUIRED,
        },
      });
    });

    [
      ["empty", ""],
      ["whitespace only", "   \n\t "],
      ["missing", undefined],
    ].forEach(([reason, value]) => {
      it(`returns a required error when yes is selected and information is ${reason}`, () => {
        const errorSummaries = formValidator.validateFurtherInformation({
          _csrf: "abcdefg",
          "deceased-has-further-information": "true",
          "deceased-further-information": value,
        });

        assert.deepEqual(errorSummaries, {
          furtherInformationInputError: {
            text: DECEASED_DETAILS_ERROR.FURTHER_INFORMATION_REQUIRED,
          },
        });
      });
    });

    it("returns an error when yes is selected and information is less than 2 characters", () => {
      const errorSummaries = formValidator.validateFurtherInformation({
        _csrf: "abcdefg",
        "deceased-has-further-information": "true",
        "deceased-further-information": "a",
      });

      assert.deepEqual(errorSummaries, {
        furtherInformationInputError: {
          text: DECEASED_DETAILS_ERROR.FURTHER_INFORMATION_MIN_MAX,
        },
      });
    });

    it("returns an error when yes is selected and information exceeds 500 characters", () => {
      const errorSummaries = formValidator.validateFurtherInformation({
        _csrf: "abcdefg",
        "deceased-has-further-information": "true",
        "deceased-further-information": "a".repeat(501),
      });

      assert.deepEqual(errorSummaries, {
        furtherInformationInputError: {
          text: DECEASED_DETAILS_ERROR.FURTHER_INFORMATION_MIN_MAX,
        },
      });
    });

    [
      ["a < b", "a less-than sign"],
      ["a > b", "a greater-than sign"],
      ["<script>alert(1)</script>", "a script tag"],
      ["bell\u0007", "a control character"],
      ["null\u0000byte", "a null byte"],
      ["zero\u200bwidth", "a zero-width character"],
      ["\u202etxt.exe", "a right-to-left override"],
    ].forEach(([value, reason]) => {
      it(`returns an error when information contains ${reason}`, () => {
        const errorSummaries = formValidator.validateFurtherInformation({
          _csrf: "abcdefg",
          "deceased-has-further-information": "true",
          "deceased-further-information": value,
        });

        assert.deepEqual(errorSummaries, {
          furtherInformationInputError: {
            text: DECEASED_DETAILS_ERROR.FURTHER_INFORMATION_INVALID_CHARACTERS,
          },
        });
      });
    });

    [
      "N/A",
      "Linked case INQ-123; the family member's inquest (see notes) & more.",
      "line one\nline two",
      "line one\r\nline two",
      "column\tone",
      "Zoë 李明 \u2019s case",
      "=SUM(A1) +1 @x -2",
      "a".repeat(500),
    ].forEach((value) => {
      it(`returns no error for the information ${JSON.stringify(value.slice(0, 40))}`, () => {
        const errorSummaries = formValidator.validateFurtherInformation({
          _csrf: "abcdefg",
          "deceased-has-further-information": "true",
          "deceased-further-information": value,
        });

        assert.deepEqual(errorSummaries, {});
      });
    });

    it("ignores the information text when no is selected", () => {
      const errorSummaries = formValidator.validateFurtherInformation({
        _csrf: "abcdefg",
        "deceased-has-further-information": "false",
        "deceased-further-information": "<script>",
      });

      assert.deepEqual(errorSummaries, {});
    });
  });
});
