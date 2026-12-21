import type {
  ClientCorrespondenceAddressSourceError,
  ClientCorrespondenceRecipientError,
  ClientDetailsFormData,
  ClientHomeAddressError,
  ClientNameDobError,
  ClientNinoError,
  ClientPrevApplicationRefError,
} from "#src/adaptors/presenters/apply/models/form.types.js";
import {
  CORRESPONDENCE_ADDRESS_SOURCE,
  CORRESPONDENCE_RECIPIENT_TYPE,
  CORRESPONDENCE_TOWN_OR_CITY_MAX_LENGTH,
  MAX_CHARACTER_LENGTH,
  NINO_REGEX,
  REFERENCE_TEXT_ALLOWED_CHARACTERS_REGEX,
  MAX_APP_REF_LENGTH,
  PREVIOUS_APPLICATION_VALUE,
} from "#src/infrastructure/locales/constants.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import { FormValidator } from "#src/utils/FormValidator.js";
import { isPreviousApplicationAnswer } from "#src/utils/previousApplicationAnswer.js";
import { normaliseFreeText } from "#src/utils/textRules.js";
import {
  validateAddressFields,
  validateNoFixedAbodeConflict,
} from "#src/adaptors/presenters/apply/ClientDetails/addressValidation.js";
import {
  correspondenceAddressValidationMessages,
  homeAddressValidationMessages,
} from "#src/adaptors/presenters/apply/ClientDetails/addressMessages.js";

export class ClientDetailsValidator extends FormValidator {
  validateClientDob(
    formBody: Partial<ClientDetailsFormData>,
  ): Partial<ClientNameDobError> {
    const errorSummaries: Partial<ClientNameDobError> = {};
    const {
      "dob-day": dateOfBirthDay,
      "dob-month": dateOfBirthMonth,
      "dob-year": dateOfBirthYear,
    } = formBody;

    const errorMessage = this.validateDateInput(
      dateOfBirthDay,
      dateOfBirthMonth,
      dateOfBirthYear,
      {
        missing: t("forms.clientDetails.errors.MISSING_DOB_INPUT"),
        nonNumeric: t("forms.clientDetails.errors.NON_NUMERIC_DATE"),
        notWholeNumber: t("forms.clientDetails.errors.NOT_WHOLE_NUMBER_DATE"),
        invalidYear: t("forms.clientDetails.errors.INVALID_YEAR"),
        invalidDate: t("forms.clientDetails.errors.INVALID_DATE"),
        futureDate: t("forms.clientDetails.errors.FUTURE_DATE"),
      },
    );

    if (typeof errorMessage === "string") {
      errorSummaries.dobInputError = {
        text: errorMessage,
      };
    }

    return errorSummaries;
  }

  validateClientName(
    formBody: Partial<ClientDetailsFormData>,
  ): Partial<ClientNameDobError> {
    const errorSummaries: Partial<ClientNameDobError> = {};

    const {
      "first-name": firstName,
      "last-name": lastName,
      "last-name-at-birth": lastNameAtBirth,
      "name-change": hasNameChanged,
    } = formBody;

    const firstNameError = this.validateWordsInput(firstName, {
      missing: t("forms.clientDetails.errors.MISSING_FIRST_NAME"),
      invalidCharacters: t(
        "forms.clientDetails.errors.FIRST_NAME_INVALID_CHARACTERS",
      ),
      exceedsMaxLength: t(
        "forms.clientDetails.errors.FIRST_NAME_EXCEEDS_MAX_CHARACTER_LENGTH",
        { max: MAX_CHARACTER_LENGTH },
      ),
    });
    if (firstNameError !== undefined) {
      errorSummaries.firstNameInputError = firstNameError;
    }

    const lastNameError = this.validateWordsInput(lastName, {
      missing: t("forms.clientDetails.errors.MISSING_LAST_NAME"),
      invalidCharacters: t(
        "forms.clientDetails.errors.LAST_NAME_INVALID_CHARACTERS",
      ),
      exceedsMaxLength: t(
        "forms.clientDetails.errors.LAST_NAME_EXCEEDS_MAX_CHARACTER_LENGTH",
        { max: MAX_CHARACTER_LENGTH },
      ),
    });
    if (lastNameError !== undefined) {
      errorSummaries.lastNameInputError = lastNameError;
    }

    if (typeof hasNameChanged !== "string") {
      errorSummaries.noRadioSelected = {
        text: t("forms.clientDetails.errors.NAME_CHANGE_NOT_SELECTED"),
      };
    }

    if (hasNameChanged === "true") {
      const lastNameAtBirthError = this.validateWordsInput(lastNameAtBirth, {
        missing: t("forms.clientDetails.errors.MISSING_LAST_NAME_AT_BIRTH"),
        invalidCharacters: t(
          "forms.clientDetails.errors.LAST_NAME_AT_BIRTH_INVALID_CHARACTERS",
        ),
        exceedsMaxLength: t(
          "forms.clientDetails.errors.LAST_NAME_AT_BIRTH_EXCEEDS_MAX_CHARACTER_LENGTH",
          { max: MAX_CHARACTER_LENGTH },
        ),
      });
      if (lastNameAtBirthError !== undefined) {
        errorSummaries.noBirthNameSpecified = lastNameAtBirthError;
      }
    }
    return errorSummaries;
  }

  validateNino(
    formBody: Partial<ClientDetailsFormData>,
  ): Partial<ClientNinoError> {
    const errorSummaries: Partial<ClientNinoError> = {};

    const { "has-nino": hasNino, "nino-input": ninoInput } = formBody;

    if (typeof hasNino !== "string") {
      errorSummaries.noRadioSelected = {
        text: t("forms.clientDetails.errors.HAS_NINO_NOT_SELECTED"),
      };
    }

    if (hasNino === "true" && typeof ninoInput === "string") {
      const nino = normaliseFreeText(ninoInput);

      if (nino === "") {
        errorSummaries.ninoInputError = {
          text: t("forms.clientDetails.errors.MISSING_NINO"),
        };
      } else if (!NINO_REGEX.test(nino)) {
        errorSummaries.ninoInputError = {
          text: t("forms.clientDetails.errors.INVALID_NINO"),
        };
      }
    }

    return errorSummaries;
  }

  validatePrevApplicationReference(
    formBody: Partial<ClientDetailsFormData>,
  ): Partial<ClientPrevApplicationRefError> {
    const errorSummaries: Partial<ClientPrevApplicationRefError> = {};
    const {
      "has-prev-application": hasPrevApplication,
      "prev-laa-reference-input": prevApplicationRef,
    } = formBody;

    if (!isPreviousApplicationAnswer(hasPrevApplication)) {
      errorSummaries.noRadioSelected = {
        text: t("forms.clientDetails.errors.HAS_PREV_APPLICATION_NOT_SELECTED"),
      };
    }

    if (
      hasPrevApplication === PREVIOUS_APPLICATION_VALUE.YES &&
      typeof prevApplicationRef === "string"
    ) {
      const reference = normaliseFreeText(prevApplicationRef);

      if (!REFERENCE_TEXT_ALLOWED_CHARACTERS_REGEX.test(reference)) {
        errorSummaries.referenceInputError = {
          text: t(
            "forms.clientDetails.errors.APPLICATION_REFERENCE_INVALID_CHARACTERS",
          ),
        };
      } else if (this.exceedsMaxLength(reference, MAX_APP_REF_LENGTH)) {
        errorSummaries.referenceInputError = {
          text: t(
            "forms.clientDetails.errors.APPLICATION_REFERENCE_EXCEEDS_MAX_CHARACTER_LENGTH",
            { max: MAX_APP_REF_LENGTH },
          ),
        };
      }
    }
    return errorSummaries;
  }

  validateHomeAddress(
    formBody: Partial<ClientDetailsFormData>,
    hasNoFixedAbode = false,
  ): Partial<ClientHomeAddressError> {
    const {
      "home-address-line-1": addressLine1,
      "home-address-line-2": addressLine2,
      "home-town-or-city": townOrCity,
      "home-county": county,
      "home-postcode": postcode,
    } = formBody;

    const addressValues = {
      addressLine1,
      addressLine2,
      townOrCity,
      county,
      postcode,
    };

    if (hasNoFixedAbode) {
      return validateNoFixedAbodeConflict(
        addressValues,
        t(
          "forms.clientDetails.errors.CONFLICTING_NO_FIXED_ABODE_AND_HOME_ADDRESS",
        ),
      );
    }

    const addressErrors = validateAddressFields(
      addressValues,
      homeAddressValidationMessages(),
    );

    const addressIsEmpty = Object.values(addressValues).every(
      (value) => value === undefined || value === "",
    );

    if (addressIsEmpty) {
      return {
        noFixedAbodeInputError: {
          text: t(
            "forms.clientDetails.errors.MISSING_HOME_ADDRESS_OR_NO_FIXED_ABODE",
          ),
        },
        ...addressErrors,
      };
    }

    return addressErrors;
  }

  validateCorrespondenceAddressSource(
    formBody: Partial<ClientDetailsFormData>,
    hasNoFixedAbode: boolean,
  ): Partial<ClientCorrespondenceAddressSourceError> {
    const errorSummaries: Partial<ClientCorrespondenceAddressSourceError> = {};

    const { "correspondence-address-source": correspondenceAddressSource } =
      formBody;

    if (typeof correspondenceAddressSource !== "string") {
      errorSummaries.noRadioSelected = {
        text: t(
          "forms.clientDetails.errors.CORRESPONDENCE_ADDRESS_SOURCE_NOT_SELECTED",
        ),
      };
      return errorSummaries;
    }

    if (
      correspondenceAddressSource ===
        CORRESPONDENCE_ADDRESS_SOURCE.USE_CLIENT_HOME_ADDRESS &&
      hasNoFixedAbode
    ) {
      errorSummaries.noRadioSelected = {
        text: t(
          "forms.clientDetails.errors.INVALID_CORRESPONDENCE_SOURCE_FOR_NO_FIXED_ABODE",
        ),
      };
    }

    return errorSummaries;
  }

  validateCorrespondenceAddress(
    formBody: Partial<ClientDetailsFormData>,
  ): Partial<ClientHomeAddressError> {
    const {
      "correspondence-address-line-1": addressLine1,
      "correspondence-address-line-2": addressLine2,
      "correspondence-town-or-city": townOrCity,
      "correspondence-county": county,
      "correspondence-postcode": postcode,
    } = formBody;

    return validateAddressFields(
      {
        addressLine1,
        addressLine2,
        townOrCity,
        county,
        postcode,
      },
      correspondenceAddressValidationMessages(),
      { townOrCityMaxLength: CORRESPONDENCE_TOWN_OR_CITY_MAX_LENGTH },
    );
  }

  validateCorrespondenceRecipient(
    formBody: Partial<ClientDetailsFormData>,
  ): Partial<ClientCorrespondenceRecipientError> {
    const errorSummaries: Partial<ClientCorrespondenceRecipientError> = {};
    const {
      "correspondence-recipient": correspondenceRecipient,
      "correspondence-recipient-person-name": personName,
      "correspondence-recipient-organisation-name": organisationName,
    } = formBody;

    if (typeof correspondenceRecipient !== "string") {
      errorSummaries.noRadioSelected = {
        text: t(
          "forms.clientDetails.errors.CORRESPONDENCE_RECIPIENT_NOT_SELECTED",
        ),
      };
      return errorSummaries;
    }

    if (correspondenceRecipient === CORRESPONDENCE_RECIPIENT_TYPE.PERSON) {
      const personNameError =
        this.#validateCorrespondenceRecipientPersonName(personName);
      if (personNameError !== undefined) {
        errorSummaries.recipientPersonNameInputError = {
          text: personNameError,
        };
        return errorSummaries;
      }
    }

    if (
      correspondenceRecipient === CORRESPONDENCE_RECIPIENT_TYPE.ORGANISATION
    ) {
      const organisationNameError =
        this.#validateCorrespondenceRecipientOrganisationName(organisationName);
      if (organisationNameError !== undefined) {
        errorSummaries.recipientOrganisationNameInputError = {
          text: organisationNameError,
        };
        return errorSummaries;
      }
    }

    return errorSummaries;
  }

  #validateCorrespondenceRecipientPersonName(
    personName: string | undefined,
  ): string | undefined {
    return this.validatePartyNameInput(personName, {
      missing: t(
        "forms.clientDetails.errors.MISSING_CORRESPONDENCE_RECIPIENT_PERSON_NAME",
      ),
      invalidCharacters: t(
        "forms.clientDetails.errors.CORRESPONDENCE_RECIPIENT_PERSON_NAME_INVALID_CHARACTERS",
      ),
      exceedsMaxLength: t(
        "forms.clientDetails.errors.CORRESPONDENCE_RECIPIENT_PERSON_NAME_EXCEEDS_MAX_CHARACTER_LENGTH",
        { max: MAX_CHARACTER_LENGTH },
      ),
    })?.text;
  }

  #validateCorrespondenceRecipientOrganisationName(
    organisationName: string | undefined,
  ): string | undefined {
    return this.validatePartyNameInput(organisationName, {
      missing: t(
        "forms.clientDetails.errors.MISSING_CORRESPONDENCE_RECIPIENT_ORGANISATION_NAME",
      ),
      invalidCharacters: t(
        "forms.clientDetails.errors.CORRESPONDENCE_RECIPIENT_ORGANISATION_NAME_INVALID_CHARACTERS",
      ),
      exceedsMaxLength: t(
        "forms.clientDetails.errors.CORRESPONDENCE_RECIPIENT_ORGANISATION_NAME_EXCEEDS_MAX_CHARACTER_LENGTH",
        { max: MAX_CHARACTER_LENGTH },
      ),
    })?.text;
  }
}
