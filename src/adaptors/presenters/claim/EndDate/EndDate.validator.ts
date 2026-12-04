import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import { FormValidator } from "#src/utils/FormValidator.js";

export interface EndDateFormData {
  "end-date-day": string;
  "end-date-month": string;
  "end-date-year": string;
}

export interface EndDateError {
  endDateInputError: { text: string };
}

export class EndDateValidator extends FormValidator {
  validateEndDate(formBody: Partial<EndDateFormData>): Partial<EndDateError> {
    const errorSummaries: Partial<EndDateError> = {};

    const {
      "end-date-day": day,
      "end-date-month": month,
      "end-date-year": year,
    } = formBody;

    const errorMessage = this.validateDateInput(day, month, year, {
      missing: t("forms.endDate.errors.MISSING_END_DATE"),
      nonNumeric: t("forms.endDate.errors.NON_NUMERIC_END_DATE"),
      notWholeNumber: t("forms.endDate.errors.NOT_WHOLE_NUMBER_END_DATE"),
      invalidYear: t("forms.endDate.errors.INVALID_YEAR_END_DATE"),
      invalidDate: t("forms.endDate.errors.INVALID_END_DATE"),
      futureDate: t("forms.endDate.errors.FUTURE_END_DATE"),
    });

    if (typeof errorMessage === "string") {
      errorSummaries.endDateInputError = { text: errorMessage };
      return errorSummaries;
    }

    return errorSummaries;
  }
}
