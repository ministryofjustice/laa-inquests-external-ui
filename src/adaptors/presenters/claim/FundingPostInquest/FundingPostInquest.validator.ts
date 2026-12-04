import { FormValidator } from "#src/utils/FormValidator.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";

export interface FundingPostInquestError {
  fundingPostInquestInputError?: { text: string };
}

export interface FundingPostInquestFormData {
  "funding-post-inquest"?: string;
}

export class FundingPostInquestValidator extends FormValidator {
  validateFunding(
    formBody: Partial<FundingPostInquestFormData>,
  ): Partial<FundingPostInquestError> {
    const errorSummaries: Partial<FundingPostInquestError> = {};
    const { "funding-post-inquest": fundingPostInquest } = formBody;

    if (typeof fundingPostInquest !== "string") {
      errorSummaries.fundingPostInquestInputError = {
        text: t("forms.fundingPostInquest.errors.MISSING_SELECTION"),
      };
    }

    return errorSummaries;
  }
}
