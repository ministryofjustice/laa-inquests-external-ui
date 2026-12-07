import type { Request, Response } from "express";

import { logger } from "#src/infrastructure/logging/logger.js";
import type { ValidateBeforeYouStartDeclarationUseCase } from "#src/use-cases/common/validateDeclaration/ValidateBeforeYouStartDeclaration.useCase.js";
import type { ClaimDeclarationFormData } from "#src/adaptors/source/inquests-api/claim/ClaimDeclaration/models/ClaimDeclaration.types.js";
import { completeStepAndRedirect } from "#src/adaptors/presenters/utils/journeyStepHelper.js";
import { JOURNEY_TYPES } from "#src/infrastructure/config/journeySequences.js";
import type { JourneyExitHelper } from "#src/adaptors/presenters/utils/JourneyExit.helper.js";

export class ClaimDeclarationAdaptor {
  validateBeforeYouStartDeclarationUseCase: ValidateBeforeYouStartDeclarationUseCase;
  readonly #journeyExitHelper: JourneyExitHelper;

  constructor(
    useCase: ValidateBeforeYouStartDeclarationUseCase,
    journeyExitHelper: JourneyExitHelper,
  ) {
    this.validateBeforeYouStartDeclarationUseCase = useCase;
    this.#journeyExitHelper = journeyExitHelper;
  }

  async renderForm(req: Request, res: Response): Promise<void> {
    const {
      locals: { csrfToken },
    } = res;

    const alreadyDeclared = req.session.claimDeclaration === true;
    await this.#journeyExitHelper.exit(req, JOURNEY_TYPES.CLAIM, () => {
      req.session.claim = undefined;
    });

    res.render("claim/claim-declaration", {
      csrfToken,
      alreadyDeclared,
    });
  }

  processForm(req: Request, res: Response): void {
    const { "claim-declaration-confirmation": declarationConfirmation } =
      req.body as ClaimDeclarationFormData;
    const result = this.validateBeforeYouStartDeclarationUseCase.execute(
      declarationConfirmation,
    );

    if (result.status === "VALIDATION_FAILED") {
      const {
        locals: { csrfToken },
      } = res;

      res.render("claim/claim-declaration", {
        csrfToken,
        errorSummaries: result.errorSummaries,
      });
      return;
    }
    req.session.claimDeclaration = true;
    logger.logInfo({
      functionName: "claim_declaration",
      message: "Claim declaration submitted",
      request: req,
      extraContext: {
        event: "claim_declaration_submitted",
      },
    });
    completeStepAndRedirect(req, res, "/claim/search", JOURNEY_TYPES.CLAIM);
  }
}
