import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import type { ClientDeclarationError } from "#src/adaptors/presenters/apply/models/form.types.js";
import type { UseCaseResult } from "#src/use-cases/common/useCaseResult.types.js";

export class ValidateClientDeclarationUseCase {
  execute(
    declarationConfirmation?: string | string[],
  ): UseCaseResult<undefined, ClientDeclarationError> {
    const hasConfirmedDeclaration =
      declarationConfirmation === "true" ||
      (Array.isArray(declarationConfirmation) &&
        declarationConfirmation.includes("true"));

    if (!hasConfirmedDeclaration) {
      return {
        status: "VALIDATION_FAILED",
        errorSummaries: {
          noDeclarationConfirmation: {
            text: t("forms.clientDeclaration.errors.NO_CONFIRMATION"),
          },
        },
      };
    }

    return {
      status: "SUCCESS",
    };
  }
}
