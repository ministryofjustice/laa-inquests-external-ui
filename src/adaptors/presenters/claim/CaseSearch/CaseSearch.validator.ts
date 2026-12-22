import { FormValidator } from "#src/utils/FormValidator.js";
import {
  CASE_REFERENCE_MAX_CHARACTER_LENGTH,
  CONTROL_CHARACTERS_REGEX,
} from "#src/infrastructure/locales/constants.js";
import { normaliseFreeText } from "#src/utils/textRules.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";

export interface CaseSearchError {
  laaReferenceInputError?: { text: string };
}

export interface CaseSearchFormData {
  "laa-reference"?: string;
}

export function getCaseSearchReference(
  formBody: Partial<CaseSearchFormData>,
): string | undefined {
  return formBody["laa-reference"];
}

export class CaseSearchValidator extends FormValidator {
  validateCaseSearch(
    formBody: Partial<CaseSearchFormData>,
  ): Partial<CaseSearchError> {
    const errorSummaries: Partial<CaseSearchError> = {};
    const laaReference = getCaseSearchReference(formBody);

    if (typeof laaReference !== "string") {
      return errorSummaries;
    }

    // Only the content is restricted: any other text is searched for, so a typo shows no
    // results. The length is counted on the value as sent, because the API caps it as received.
    if (normaliseFreeText(laaReference) === "") {
      errorSummaries.laaReferenceInputError = {
        text: t("forms.caseSearch.errors.MISSING_CASE_REFERENCE"),
      };
    } else if (CONTROL_CHARACTERS_REGEX.test(laaReference)) {
      errorSummaries.laaReferenceInputError = {
        text: t("forms.caseSearch.errors.CASE_REFERENCE_INVALID_CHARACTERS"),
      };
    } else if (
      this.exceedsMaxLength(laaReference, CASE_REFERENCE_MAX_CHARACTER_LENGTH)
    ) {
      errorSummaries.laaReferenceInputError = {
        text: t(
          "forms.caseSearch.errors.CASE_REFERENCE_EXCEEDS_MAX_CHARACTER_LENGTH",
          { max: CASE_REFERENCE_MAX_CHARACTER_LENGTH },
        ),
      };
    }

    return errorSummaries;
  }
}
