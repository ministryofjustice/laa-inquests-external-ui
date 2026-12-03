import {
  CORRESPONDENCE_TOWN_OR_CITY_MAX_LENGTH,
  HOME_ADDRESS_MAX_LENGTH,
  HOME_ADDRESS_MIN_LENGTH,
  HOME_COUNTY_MAX_LENGTH,
  HOME_COUNTY_MIN_LENGTH,
  HOME_POSTCODE_MAX_LENGTH,
  HOME_POSTCODE_MIN_LENGTH,
  HOME_TOWN_OR_CITY_MAX_LENGTH,
} from "#src/infrastructure/locales/constants.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import type { AddressValidationMessages } from "#src/adaptors/presenters/apply/ClientDetails/addressValidation.js";

const ADDRESS_LENGTH = {
  min: HOME_ADDRESS_MIN_LENGTH,
  max: HOME_ADDRESS_MAX_LENGTH,
};
const COUNTY_LENGTH = {
  min: HOME_COUNTY_MIN_LENGTH,
  max: HOME_COUNTY_MAX_LENGTH,
};
const POSTCODE_LENGTH = {
  min: HOME_POSTCODE_MIN_LENGTH,
  max: HOME_POSTCODE_MAX_LENGTH,
};

// Built per call, not at module load, so each message is looked up when it is shown.
export const homeAddressValidationMessages = (): AddressValidationMessages => ({
  line1Missing: t("forms.clientDetails.errors.MISSING_HOME_ADDRESS_LINE_1"),
  line1MinMax: t(
    "forms.clientDetails.errors.HOME_ADDRESS_LINE_1_MIN_MAX_LENGTH",
    ADDRESS_LENGTH,
  ),
  line1RequiresAlphanumeric: t(
    "forms.clientDetails.errors.HOME_ADDRESS_LINE_1_REQUIRES_ALPHANUMERIC_CHARACTER",
  ),
  line1InvalidCharacters: t(
    "forms.clientDetails.errors.HOME_ADDRESS_LINE_1_INVALID_CHARACTERS",
  ),
  line2MinMax: t(
    "forms.clientDetails.errors.HOME_ADDRESS_LINE_2_MIN_MAX_LENGTH",
    ADDRESS_LENGTH,
  ),
  line2RequiresAlphanumeric: t(
    "forms.clientDetails.errors.HOME_ADDRESS_LINE_2_REQUIRES_ALPHANUMERIC_CHARACTER",
  ),
  line2InvalidCharacters: t(
    "forms.clientDetails.errors.HOME_ADDRESS_LINE_2_INVALID_CHARACTERS",
  ),
  townOrCityMissing: t("forms.clientDetails.errors.MISSING_HOME_TOWN_OR_CITY"),
  townOrCityMinMax: t(
    "forms.clientDetails.errors.HOME_TOWN_OR_CITY_MIN_MAX_LENGTH",
    { min: HOME_ADDRESS_MIN_LENGTH, max: HOME_TOWN_OR_CITY_MAX_LENGTH },
  ),
  townOrCityInvalidCharacters: t(
    "forms.clientDetails.errors.HOME_TOWN_OR_CITY_INVALID_CHARACTERS",
  ),
  countyMinMax: t(
    "forms.clientDetails.errors.HOME_COUNTY_MIN_MAX_LENGTH",
    COUNTY_LENGTH,
  ),
  countyInvalidCharacters: t(
    "forms.clientDetails.errors.HOME_COUNTY_INVALID_CHARACTERS",
  ),
  postcodeMissing: t("forms.clientDetails.errors.MISSING_HOME_POSTCODE"),
  postcodeMinMax: t(
    "forms.clientDetails.errors.HOME_POSTCODE_MIN_MAX_LENGTH",
    POSTCODE_LENGTH,
  ),
  postcodeInvalidCharacters: t(
    "forms.clientDetails.errors.HOME_POSTCODE_INVALID_CHARACTERS",
  ),
});

export const correspondenceAddressValidationMessages =
  (): AddressValidationMessages => ({
    line1Missing: t(
      "forms.clientDetails.errors.MISSING_CORRESPONDENCE_ADDRESS_LINE_1",
    ),
    line1MinMax: t(
      "forms.clientDetails.errors.CORRESPONDENCE_ADDRESS_LINE_1_MIN_MAX_LENGTH",
      ADDRESS_LENGTH,
    ),
    line1RequiresAlphanumeric: t(
      "forms.clientDetails.errors.CORRESPONDENCE_ADDRESS_LINE_1_REQUIRES_ALPHANUMERIC_CHARACTER",
    ),
    line1InvalidCharacters: t(
      "forms.clientDetails.errors.CORRESPONDENCE_ADDRESS_LINE_1_INVALID_CHARACTERS",
    ),
    line2MinMax: t(
      "forms.clientDetails.errors.CORRESPONDENCE_ADDRESS_LINE_2_MIN_MAX_LENGTH",
      ADDRESS_LENGTH,
    ),
    line2RequiresAlphanumeric: t(
      "forms.clientDetails.errors.CORRESPONDENCE_ADDRESS_LINE_2_REQUIRES_ALPHANUMERIC_CHARACTER",
    ),
    line2InvalidCharacters: t(
      "forms.clientDetails.errors.CORRESPONDENCE_ADDRESS_LINE_2_INVALID_CHARACTERS",
    ),
    townOrCityMissing: t(
      "forms.clientDetails.errors.MISSING_CORRESPONDENCE_TOWN_OR_CITY",
    ),
    townOrCityMinMax: t(
      "forms.clientDetails.errors.CORRESPONDENCE_TOWN_OR_CITY_MIN_MAX_LENGTH",
      {
        min: HOME_ADDRESS_MIN_LENGTH,
        max: CORRESPONDENCE_TOWN_OR_CITY_MAX_LENGTH,
      },
    ),
    townOrCityInvalidCharacters: t(
      "forms.clientDetails.errors.CORRESPONDENCE_TOWN_OR_CITY_INVALID_CHARACTERS",
    ),
    countyMinMax: t(
      "forms.clientDetails.errors.CORRESPONDENCE_COUNTY_MIN_MAX_LENGTH",
      COUNTY_LENGTH,
    ),
    countyInvalidCharacters: t(
      "forms.clientDetails.errors.CORRESPONDENCE_COUNTY_INVALID_CHARACTERS",
    ),
    postcodeMissing: t(
      "forms.clientDetails.errors.MISSING_CORRESPONDENCE_POSTCODE",
    ),
    postcodeMinMax: t(
      "forms.clientDetails.errors.CORRESPONDENCE_POSTCODE_MIN_MAX_LENGTH",
      POSTCODE_LENGTH,
    ),
    postcodeInvalidCharacters: t(
      "forms.clientDetails.errors.CORRESPONDENCE_POSTCODE_INVALID_CHARACTERS",
    ),
  });
