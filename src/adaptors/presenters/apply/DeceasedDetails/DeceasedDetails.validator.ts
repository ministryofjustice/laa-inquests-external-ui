import {
  DECEASED_CORONER_REFERENCE_MAX_CHARACTER_LENGTH,
  DECEASED_DETAILS_ERROR,
  DECEASED_FURTHER_INFORMATION_MAX_CHARACTER_LENGTH,
  DECEASED_FURTHER_INFORMATION_MIN_CHARACTER_LENGTH,
  DECEASED_RELATIONSHIP_MAX_CHARACTER_LENGTH,
  EMPTY_ARR_LENGTH,
  REFERENCE_TEXT_ALLOWED_CHARACTERS_REGEX,
} from "#src/infrastructure/locales/constants.js";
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
      missing: DECEASED_DETAILS_ERROR.MISSING_FIRST_NAME,
      invalidCharacters: DECEASED_DETAILS_ERROR.FIRST_NAME_INVALID_CHARACTERS,
      exceedsMaxLength:
        DECEASED_DETAILS_ERROR.FIRST_NAME_EXCEEDS_MAX_CHARACTER_LENGTH,
    });
    if (firstNameError !== undefined) {
      errorSummaries.firstNameInputError = firstNameError;
    }

    const lastNameError = this.validateWordsInput(lastName, {
      missing: DECEASED_DETAILS_ERROR.MISSING_LAST_NAME,
      invalidCharacters: DECEASED_DETAILS_ERROR.LAST_NAME_INVALID_CHARACTERS,
      exceedsMaxLength:
        DECEASED_DETAILS_ERROR.LAST_NAME_EXCEEDS_MAX_CHARACTER_LENGTH,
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
        missing: DECEASED_DETAILS_ERROR.MISSING_DATE_OF_DEATH_INPUT,
        nonNumeric: DECEASED_DETAILS_ERROR.NON_NUMERIC_DATE_OF_DEATH,
        notWholeNumber: DECEASED_DETAILS_ERROR.NOT_WHOLE_NUMBER_DATE_OF_DEATH,
        invalidYear: DECEASED_DETAILS_ERROR.INVALID_YEAR_OF_DEATH,
        invalidDate: DECEASED_DETAILS_ERROR.INVALID_DATE,
        futureDate: DECEASED_DETAILS_ERROR.FUTURE_DATE_OF_DEATH,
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
        text: DECEASED_DETAILS_ERROR.DATE_OF_DEATH_BEFORE_DATE_OF_BIRTH,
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
        missing: DECEASED_DETAILS_ERROR.MISSING_DATE_OF_BIRTH_INPUT,
        nonNumeric: DECEASED_DETAILS_ERROR.NON_NUMERIC_DATE_OF_BIRTH,
        notWholeNumber: DECEASED_DETAILS_ERROR.NOT_WHOLE_NUMBER_DATE_OF_BIRTH,
        invalidYear: DECEASED_DETAILS_ERROR.INVALID_YEAR_OF_BIRTH,
        invalidDate: DECEASED_DETAILS_ERROR.INVALID_DATE,
        futureDate: DECEASED_DETAILS_ERROR.FUTURE_DATE_OF_BIRTH,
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
        text: DECEASED_DETAILS_ERROR.DATE_OF_BIRTH_AFTER_DATE_OF_DEATH,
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
        text: DECEASED_DETAILS_ERROR.RELATIONSHIP_SELECTION_REQUIRED,
      };
      return errorSummaries;
    }

    if (hasClientRelationship === "false") {
      return errorSummaries;
    }

    const relationshipError = this.validateWordsInput(
      clientRelationship,
      {
        missing: DECEASED_DETAILS_ERROR.RELATIONSHIP_REQUIRED_MIN_MAX,
        invalidCharacters:
          DECEASED_DETAILS_ERROR.RELATIONSHIP_INVALID_CHARACTERS,
        exceedsMaxLength:
          DECEASED_DETAILS_ERROR.RELATIONSHIP_EXCEEDS_MAX_CHARACTER_LENGTH,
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
        text: DECEASED_DETAILS_ERROR.CORONER_REFERENCE_INVALID_CHARACTERS,
      };
    } else if (
      this.exceedsMaxLength(
        normalizedCoronerReference,
        DECEASED_CORONER_REFERENCE_MAX_CHARACTER_LENGTH,
      )
    ) {
      errorSummaries.coronerReferenceInputError = {
        text: DECEASED_DETAILS_ERROR.CORONER_REFERENCE_EXCEEDS_MAX_CHARACTER_LENGTH,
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
        text: DECEASED_DETAILS_ERROR.FURTHER_INFORMATION_SELECTION_REQUIRED,
      };
      return errorSummaries;
    }

    if (
      hasFurtherInformation === "true" &&
      typeof furtherInformation === "string"
    ) {
      if (hasUnsafeProseCharacters(furtherInformation)) {
        errorSummaries.furtherInformationInputError = {
          text: DECEASED_DETAILS_ERROR.FURTHER_INFORMATION_INVALID_CHARACTERS,
        };
      } else if (
        furtherInformation.length > EMPTY_ARR_LENGTH &&
        this.validateMinMaxLength(
          furtherInformation,
          DECEASED_FURTHER_INFORMATION_MIN_CHARACTER_LENGTH,
          DECEASED_FURTHER_INFORMATION_MAX_CHARACTER_LENGTH,
        )
      ) {
        errorSummaries.furtherInformationInputError = {
          text: DECEASED_DETAILS_ERROR.FURTHER_INFORMATION_MIN_MAX,
        };
      }
    }

    return errorSummaries;
  }
}
