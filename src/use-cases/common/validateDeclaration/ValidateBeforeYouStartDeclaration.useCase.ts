import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import type { BeforeYouStartDeclarationError } from "#src/use-cases/common/validateDeclaration/models/validateBeforeYouStartDeclaration.types.js";
import type { UseCaseResult } from "#src/use-cases/common/useCaseResult.types.js";

export class ValidateBeforeYouStartDeclarationUseCase {
  execute(
    declarationConfirmation?: string,
  ): UseCaseResult<undefined, BeforeYouStartDeclarationError> {
    const hasConfirmedDeclaration = declarationConfirmation === "true";

    if (!hasConfirmedDeclaration) {
      return {
        status: "VALIDATION_FAILED",
        errorSummaries: {
          noDeclarationConfirmation: {
            text: t("forms.beforeYouStartDeclaration.errors.NO_CONFIRMATION"),
          },
        },
      };
    }

    return {
      status: "SUCCESS",
    };
  }
}
