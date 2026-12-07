import { VALIDATE_APPLICATION_ERROR } from "#src/infrastructure/locales/constants.js";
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
            text: VALIDATE_APPLICATION_ERROR.NO_CORONERS_LETTER,
          },
        },
      };
    }

    return {
      status: "SUCCESS",
    };
  }
}
