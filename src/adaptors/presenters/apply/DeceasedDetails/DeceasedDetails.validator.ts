import {
  DECEASED_CORONER_REFERENCE_MAX_CHARACTER_LENGTH,
  DECEASED_FURTHER_INFORMATION_MAX_CHARACTER_LENGTH,
  DECEASED_FURTHER_INFORMATION_MIN_CHARACTER_LENGTH,
  DECEASED_RELATIONSHIP_MIN_CHARACTER_LENGTH,
  DECEASED_RELATIONSHIP_MAX_CHARACTER_LENGTH,
  MAX_CHARACTER_LENGTH,
  REFERENCE_TEXT_ALLOWED_CHARACTERS_REGEX,
} from "#src/infrastructure/locales/constants.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import { FormValidator } from "#src/utils/FormValidator.js";
import type { DateParts } from "#src/utils/FormValidator.js";
import {
  hasUnsafeProseCharacters,
  normaliseFreeText,
} from "#src/utils/textRules.js";
import type {
  DeceasedClientRelationshipError,
  DeceasedCoronerReferenceError,
  DeceasedDateOfBirthError,
  DeceasedDateOfDeathError,
  DeceasedDetailsFormData,
  DeceasedFurtherInformationError,
  DeceasedNameError,
} from "../models/form.types.js";

export class DeceasedDetailsValidator extends FormValidator {
  validateName(formBody: Partial<DeceasedDetailsFormData>): DeceasedNameError {
    const errorSummaries: Partial<DeceasedNameError> = {};

    const { "deceased-first-name": firstName, "deceased-last-name": lastName } =
      formBody;

    const firstNameError = this.validateWordsInput(firstName, {
      missing: t("forms.deceasedDetails.errors.MISSING_FIRST_NAME"),
      invalidCharacters: t(
        "forms.deceasedDetails.errors.FIRST_NAME_INVALID_CHARACTERS",
      ),
      exceedsMaxLength: t(
        "forms.deceasedDetails.errors.FIRST_NAME_EXCEEDS_MAX_CHARACTER_LENGTH",
        { max: MAX_CHARACTER_LENGTH },
      ),
    });
    if (firstNameError !== undefined) {
      errorSummaries.firstNameInputError = firstNameError;
    }

    const lastNameError = this.validateWordsInput(lastName, {
      missing: t("forms.deceasedDetails.errors.MISSING_LAST_NAME"),
      invalidCharacters: t(
        "forms.deceasedDetails.errors.LAST_NAME_INVALID_CHARACTERS",
      ),
      exceedsMaxLength: t(
        "forms.deceasedDetails.errors.LAST_NAME_EXCEEDS_MAX_CHARACTER_LENGTH",
        { max: MAX_CHARACTER_LENGTH },
      ),
    });
    if (lastNameError !== undefined) {
      errorSummaries.lastNameInputError = lastNameError;
    }

    return errorSummaries;
  }

  validateDeceasedDateOfDeath(
    formBody: Partial<DeceasedDetailsFormData>,
    dateOfBirth?: DateParts,
  ): Partial<DeceasedDateOfDeathError> {
    const errorSummaries: Partial<DeceasedDateOfDeathError> = {};

    const {
      "deceased-date-of-death-day": dateOfDeathDay,
      "deceased-date-of-death-month": dateOfDeathMonth,
      "deceased-date-of-death-year": dateOfDeathYear,
    } = formBody;

    const errorMessage = this.validateDateInput(
      dateOfDeathDay,
      dateOfDeathMonth,
      dateOfDeathYear,
      {
        missing: t("forms.deceasedDetails.errors.MISSING_DATE_OF_DEATH_INPUT"),
        nonNumeric: t("forms.deceasedDetails.errors.NON_NUMERIC_DATE_OF_DEATH"),
        notWholeNumber: t(
          "forms.deceasedDetails.errors.NOT_WHOLE_NUMBER_DATE_OF_DEATH",
        ),
        invalidYear: t("forms.deceasedDetails.errors.INVALID_YEAR_OF_DEATH"),
        invalidDate: t("forms.deceasedDetails.errors.INVALID_DATE_OF_DEATH"),
        futureDate: t("forms.deceasedDetails.errors.FUTURE_DATE_OF_DEATH"),
      },
    );

    if (typeof errorMessage === "string") {
      errorSummaries.dateOfDeathInputError = {
        text: errorMessage,
      };
      return errorSummaries;
    }

    if (
      dateOfBirth !== undefined &&
      this.isDateStrictlyAfter(dateOfBirth, {
        day: dateOfDeathDay,
        month: dateOfDeathMonth,
        year: dateOfDeathYear,
      })
    ) {
      errorSummaries.dateOfDeathInputError = {
        text: t(
          "forms.deceasedDetails.errors.DATE_OF_DEATH_BEFORE_DATE_OF_BIRTH",
        ),
      };
    }

    return errorSummaries;
  }

  validateDeceasedDateOfBirth(
    formBody: Partial<DeceasedDetailsFormData>,
    dateOfDeath?: DateParts,
  ): Partial<DeceasedDateOfBirthError> {
    const errorSummaries: Partial<DeceasedDateOfBirthError> = {};

    const {
      "deceased-date-of-birth-day": dateOfBirthDay,
      "deceased-date-of-birth-month": dateOfBirthMonth,
      "deceased-date-of-birth-year": dateOfBirthYear,
    } = formBody;

    const errorMessage = this.validateDateInput(
      dateOfBirthDay,
      dateOfBirthMonth,
      dateOfBirthYear,
      {
        missing: t("forms.deceasedDetails.errors.MISSING_DATE_OF_BIRTH_INPUT"),
        nonNumeric: t("forms.deceasedDetails.errors.NON_NUMERIC_DATE_OF_BIRTH"),
        notWholeNumber: t(
          "forms.deceasedDetails.errors.NOT_WHOLE_NUMBER_DATE_OF_BIRTH",
        ),
        invalidYear: t("forms.deceasedDetails.errors.INVALID_YEAR_OF_BIRTH"),
        invalidDate: t("forms.deceasedDetails.errors.INVALID_DATE_OF_BIRTH"),
        futureDate: t("forms.deceasedDetails.errors.FUTURE_DATE_OF_BIRTH"),
      },
    );

    if (typeof errorMessage === "string") {
      errorSummaries.dateOfBirthInputError = {
        text: errorMessage,
      };
      return errorSummaries;
    }

    if (
      dateOfDeath !== undefined &&
      this.isDateStrictlyAfter(
        {
          day: dateOfBirthDay,
          month: dateOfBirthMonth,
          year: dateOfBirthYear,
        },
        dateOfDeath,
      )
    ) {
      errorSummaries.dateOfBirthInputError = {
        text: t(
          "forms.deceasedDetails.errors.DATE_OF_BIRTH_AFTER_DATE_OF_DEATH",
        ),
      };
    }

    return errorSummaries;
  }

  validateClientRelationship(
    formBody: Partial<DeceasedDetailsFormData>,
  ): Partial<DeceasedClientRelationshipError> {
    const errorSummaries: Partial<DeceasedClientRelationshipError> = {};
    const {
      "deceased-has-client-relationship": hasClientRelationship,
      "deceased-client-relationship": clientRelationship,
    } = formBody;

    if (typeof hasClientRelationship !== "string") {
      errorSummaries.hasClientRelationshipInputError = {
        text: t("forms.deceasedDetails.errors.RELATIONSHIP_SELECTION_REQUIRED"),
      };
      return errorSummaries;
    }

    if (hasClientRelationship === "false") {
      return errorSummaries;
    }

    const relationshipError = this.validateWordsInput(
      clientRelationship,
      {
        missing: t("forms.deceasedDetails.errors.MISSING_RELATIONSHIP"),
        invalidCharacters: t(
          "forms.deceasedDetails.errors.RELATIONSHIP_INVALID_CHARACTERS",
        ),
        exceedsMaxLength: t(
          "forms.deceasedDetails.errors.RELATIONSHIP_EXCEEDS_MAX_CHARACTER_LENGTH",
          {
            min: DECEASED_RELATIONSHIP_MIN_CHARACTER_LENGTH,
            max: DECEASED_RELATIONSHIP_MAX_CHARACTER_LENGTH,
          },
        ),
      },
      DECEASED_RELATIONSHIP_MAX_CHARACTER_LENGTH,
    );
    if (relationshipError !== undefined) {
      errorSummaries.clientRelationshipInputError = relationshipError;
    }

    return errorSummaries;
  }

  validateCoronerReference(
    formBody: Partial<DeceasedDetailsFormData>,
  ): Partial<DeceasedCoronerReferenceError> {
    const errorSummaries: Partial<DeceasedCoronerReferenceError> = {};
    const { "deceased-coroner-reference": coronerReference } = formBody;

    if (typeof coronerReference !== "string") {
      return errorSummaries;
    }

    const normalizedCoronerReference = normaliseFreeText(coronerReference);

    if (
      !REFERENCE_TEXT_ALLOWED_CHARACTERS_REGEX.test(normalizedCoronerReference)
    ) {
      errorSummaries.coronerReferenceInputError = {
        text: t(
          "forms.deceasedDetails.errors.CORONER_REFERENCE_INVALID_CHARACTERS",
        ),
      };
    } else if (
      this.exceedsMaxLength(
        normalizedCoronerReference,
        DECEASED_CORONER_REFERENCE_MAX_CHARACTER_LENGTH,
      )
    ) {
      errorSummaries.coronerReferenceInputError = {
        text: t(
          "forms.deceasedDetails.errors.CORONER_REFERENCE_EXCEEDS_MAX_CHARACTER_LENGTH",
          { max: DECEASED_CORONER_REFERENCE_MAX_CHARACTER_LENGTH },
        ),
      };
    }

    return errorSummaries;
  }

  validateFurtherInformation(
    formBody: Partial<DeceasedDetailsFormData>,
  ): Partial<DeceasedFurtherInformationError> {
    const errorSummaries: Partial<DeceasedFurtherInformationError> = {};
    const {
      "deceased-has-further-information": hasFurtherInformation,
      "deceased-further-information": furtherInformation,
    } = formBody;

    if (typeof hasFurtherInformation !== "string") {
      errorSummaries.hasFurtherInformationInputError = {
        text: t(
          "forms.deceasedDetails.errors.FURTHER_INFORMATION_SELECTION_REQUIRED",
        ),
      };
      return errorSummaries;
    }

    if (hasFurtherInformation !== "true") {
      return errorSummaries;
    }

    if (
      typeof furtherInformation !== "string" ||
      normaliseFreeText(furtherInformation) === ""
    ) {
      errorSummaries.furtherInformationInputError = {
        text: t("forms.deceasedDetails.errors.FURTHER_INFORMATION_REQUIRED"),
      };
    } else if (hasUnsafeProseCharacters(furtherInformation)) {
      errorSummaries.furtherInformationInputError = {
        text: t(
          "forms.deceasedDetails.errors.FURTHER_INFORMATION_INVALID_CHARACTERS",
        ),
      };
    } else if (
      this.validateMinMaxLength(
        furtherInformation,
        DECEASED_FURTHER_INFORMATION_MIN_CHARACTER_LENGTH,
        DECEASED_FURTHER_INFORMATION_MAX_CHARACTER_LENGTH,
      )
    ) {
      errorSummaries.furtherInformationInputError = {
        text: t("forms.deceasedDetails.errors.FURTHER_INFORMATION_MIN_MAX", {
          min: DECEASED_FURTHER_INFORMATION_MIN_CHARACTER_LENGTH,
          max: DECEASED_FURTHER_INFORMATION_MAX_CHARACTER_LENGTH,
        }),
      };
    }

    return errorSummaries;
  }
}
