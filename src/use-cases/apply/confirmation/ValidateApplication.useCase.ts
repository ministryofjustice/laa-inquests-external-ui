import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import type { UploadCoronersLetterError } from "#src/adaptors/presenters/apply/models/form.types.js";
import type { ConfirmationSessionState } from "#src/use-cases/apply/confirmation/models/confirmationSessionState.types.js";
import type { UseCaseResult } from "#src/use-cases/common/useCaseResult.types.js";

export class ValidateApplicationUseCase {
  execute(
    state: ConfirmationSessionState,
  ): UseCaseResult<undefined, UploadCoronersLetterError> {
    if (state.coronersLetterId === undefined) {
      return {
        status: "VALIDATION_FAILED",
        errorSummaries: {
          coronersLetterError: {
            text: t("forms.validateApplication.errors.NO_CORONERS_LETTER"),
          },
        },
      };
    }

    return {
      status: "SUCCESS",
    };
  }
}
