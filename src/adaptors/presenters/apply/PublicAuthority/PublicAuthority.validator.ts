import { EMPTY_ARR_LENGTH } from "#src/infrastructure/locales/constants.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import { FormValidator } from "#src/utils/FormValidator.js";

export interface PublicAuthorityError {
  noPublicAuthoritySelected?: { text: string };
}

export interface PublicAuthorityFormData {
  publicAuthorityOption?: string | string[];
}

export class PublicAuthorityValidator extends FormValidator {
  validatePublicAuthorityInput(
    formBody: Partial<PublicAuthorityFormData>,
  ): Partial<PublicAuthorityError> {
    const errorSummaries: Partial<PublicAuthorityError> = {};

    const { publicAuthorityOption } = formBody;

    const selectedOptions = Array.isArray(publicAuthorityOption)
      ? publicAuthorityOption
      : typeof publicAuthorityOption === "string"
        ? [publicAuthorityOption]
        : [];

    if (selectedOptions.length === EMPTY_ARR_LENGTH) {
      errorSummaries.noPublicAuthoritySelected = {
        text: t("forms.publicAuthority.errors.NO_SELECTION"),
      };
    }

    return errorSummaries;
  }
}
