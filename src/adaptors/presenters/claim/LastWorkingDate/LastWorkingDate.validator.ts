import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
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
      missing: t("forms.lastWorkingDate.errors.MISSING_LAST_WORKING_DATE"),
      nonNumeric: t(
        "forms.lastWorkingDate.errors.NON_NUMERIC_LAST_WORKING_DATE",
      ),
      notWholeNumber: t(
        "forms.lastWorkingDate.errors.NOT_WHOLE_NUMBER_LAST_WORKING_DATE",
      ),
      invalidYear: t(
        "forms.lastWorkingDate.errors.INVALID_YEAR_LAST_WORKING_DATE",
      ),
      invalidDate: t("forms.lastWorkingDate.errors.INVALID_LAST_WORKING_DATE"),
      futureDate: t("forms.lastWorkingDate.errors.FUTURE_LAST_WORKING_DATE"),
    });

    if (typeof errorMessage === "string") {
      errorSummaries.lastWorkingDateInputError = { text: errorMessage };
      return errorSummaries;
    }

    return errorSummaries;
  }
}
