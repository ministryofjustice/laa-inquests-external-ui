import { strict as assert } from "assert";
import { LastWorkingDateValidator } from "#src/adaptors/presenters/claim/LastWorkingDate/LastWorkingDate.validator.js";
import { copyGroup } from "#tests/unit/helpers/copy.js";

const LAST_WORKING_DATE_ERROR = copyGroup("forms.lastWorkingDate.errors");

describe("LastWorkingDate validator", () => {
  describe("validateLastWorkingDate", () => {
    it("returns a missing error when all fields are empty", () => {
      const validator = new LastWorkingDateValidator();

      const errors = validator.validateLastWorkingDate({
        "last-working-date-day": "",
        "last-working-date-month": "",
        "last-working-date-year": "",
      });

      assert.deepEqual(errors, {
        lastWorkingDateInputError: {
          text: LAST_WORKING_DATE_ERROR.MISSING_LAST_WORKING_DATE,
        },
      });
    });

    it("returns a missing error when some fields are empty", () => {
      const validator = new LastWorkingDateValidator();

      const errors = validator.validateLastWorkingDate({
        "last-working-date-day": "21",
        "last-working-date-month": "",
        "last-working-date-year": "2026",
      });

      assert.deepEqual(errors, {
        lastWorkingDateInputError: {
          text: LAST_WORKING_DATE_ERROR.MISSING_LAST_WORKING_DATE,
        },
      });
    });

    it("returns a non-numeric error when fields contain non-numeric values", () => {
      const validator = new LastWorkingDateValidator();

      const errors = validator.validateLastWorkingDate({
        "last-working-date-day": "aa",
        "last-working-date-month": "bb",
        "last-working-date-year": "cccc",
      });

      assert.deepEqual(errors, {
        lastWorkingDateInputError: {
          text: LAST_WORKING_DATE_ERROR.NON_NUMERIC_LAST_WORKING_DATE,
        },
      });
    });

    it("returns a not-whole-number error when a field contains a decimal", () => {
      const validator = new LastWorkingDateValidator();

      const errors = validator.validateLastWorkingDate({
        "last-working-date-day": "1.5",
        "last-working-date-month": "1",
        "last-working-date-year": "2000",
      });

      assert.deepEqual(errors, {
        lastWorkingDateInputError: {
          text: LAST_WORKING_DATE_ERROR.NOT_WHOLE_NUMBER_LAST_WORKING_DATE,
        },
      });
    });

    it("returns an invalid year error when the year is not 4 digits", () => {
      const validator = new LastWorkingDateValidator();

      const errors = validator.validateLastWorkingDate({
        "last-working-date-day": "1",
        "last-working-date-month": "1",
        "last-working-date-year": "100",
      });

      assert.deepEqual(errors, {
        lastWorkingDateInputError: {
          text: LAST_WORKING_DATE_ERROR.INVALID_YEAR_LAST_WORKING_DATE,
        },
      });
    });

    it("returns an invalid date error when the date does not exist", () => {
      const validator = new LastWorkingDateValidator();

      const errors = validator.validateLastWorkingDate({
        "last-working-date-day": "32",
        "last-working-date-month": "13",
        "last-working-date-year": "2025",
      });

      assert.deepEqual(errors, {
        lastWorkingDateInputError: {
          text: LAST_WORKING_DATE_ERROR.INVALID_LAST_WORKING_DATE,
        },
      });
    });

    it("returns error when the date is in the future", () => {
      const validator = new LastWorkingDateValidator();

      const errors = validator.validateLastWorkingDate({
        "last-working-date-day": "1",
        "last-working-date-month": "1",
        "last-working-date-year": "2099",
      });

      assert.deepEqual(errors, {
        lastWorkingDateInputError: {
          text: LAST_WORKING_DATE_ERROR.FUTURE_LAST_WORKING_DATE,
        },
      });
    });

    it("returns no errors when the date is a valid date in the past", () => {
      const validator = new LastWorkingDateValidator();

      const errors = validator.validateLastWorkingDate({
        "last-working-date-day": "21",
        "last-working-date-month": "3",
        "last-working-date-year": "2026",
      });

      assert.deepEqual(errors, {});
    });

    it("returns no errors when the date is yesterday", () => {
      const validator = new LastWorkingDateValidator();
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      const errors = validator.validateLastWorkingDate({
        "last-working-date-day": String(yesterday.getDate()),
        "last-working-date-month": String(yesterday.getMonth() + 1),
        "last-working-date-year": String(yesterday.getFullYear()),
      });

      assert.deepEqual(errors, {});
    });

    it("returns no errors when the date is today", () => {
      const validator = new LastWorkingDateValidator();
      const today = new Date();

      const errors = validator.validateLastWorkingDate({
        "last-working-date-day": String(today.getDate()),
        "last-working-date-month": String(today.getMonth() + 1),
        "last-working-date-year": String(today.getFullYear()),
      });

      assert.deepEqual(errors, {});
    });
  });
});
