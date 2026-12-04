import { LAST_WORKING_DATE_ERROR } from "#src/infrastructure/locales/constants.js";
import { FormValidator } from "#src/utils/FormValidator.js";

export interface LastWorkingDateFormData {
  "last-working-date-day": string;
  "last-working-date-month": string;
  "last-working-date-year": string;
}

export interface LastWorkingDateError {
  lastWorkingDateInputError: { text: string };
}

export class LastWorkingDateValidator extends FormValidator {
  validateLastWorkingDate(
    formBody: Partial<LastWorkingDateFormData>,
  ): Partial<LastWorkingDateError> {
    const errorSummaries: Partial<LastWorkingDateError> = {};

    const {
      "last-working-date-day": day,
      "last-working-date-month": month,
      "last-working-date-year": year,
    } = formBody;

    const errorMessage = this.validateDateInput(day, month, year, {
      missing: LAST_WORKING_DATE_ERROR.MISSING_LAST_WORKING_DATE,
      nonNumeric: LAST_WORKING_DATE_ERROR.NON_NUMERIC_LAST_WORKING_DATE,
      notWholeNumber:
        LAST_WORKING_DATE_ERROR.NOT_WHOLE_NUMBER_LAST_WORKING_DATE,
      invalidYear: LAST_WORKING_DATE_ERROR.INVALID_YEAR_LAST_WORKING_DATE,
      invalidDate: LAST_WORKING_DATE_ERROR.INVALID_LAST_WORKING_DATE,
      futureDate: LAST_WORKING_DATE_ERROR.FUTURE_LAST_WORKING_DATE,
    });

    if (typeof errorMessage === "string") {
      errorSummaries.lastWorkingDateInputError = { text: errorMessage };
      return errorSummaries;
    }

    return errorSummaries;
  }
}
