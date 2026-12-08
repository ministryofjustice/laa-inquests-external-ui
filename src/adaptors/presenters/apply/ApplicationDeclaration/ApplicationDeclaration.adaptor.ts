import type { Request, Response } from "express";
import { randomUUID } from "node:crypto";

import { logger } from "#src/infrastructure/logging/logger.js";
import { completeStepAndRedirect } from "#src/adaptors/presenters/utils/journeyStepHelper.js";
import { JOURNEY_TYPES } from "#src/infrastructure/config/journeySequences.js";
import type { ValidateBeforeYouStartDeclarationUseCase } from "#src/use-cases/common/validateDeclaration/ValidateBeforeYouStartDeclaration.useCase.js";
import type { ApplicationDeclarationFormData } from "#src/adaptors/presenters/apply/ApplicationDeclaration/models/ApplicationDeclaration.types.js";
import type { SessionFileCleaner } from "#src/adaptors/presenters/utils/SessionFileCleaner.js";

export class ApplicationDeclarationAdaptor {
  validateBeforeYouStartDeclarationUseCase: ValidateBeforeYouStartDeclarationUseCase;
  readonly #sessionFileCleaner: SessionFileCleaner;

  constructor(
    useCase: ValidateBeforeYouStartDeclarationUseCase,
    sessionFileCleaner: SessionFileCleaner,
  ) {
    this.validateBeforeYouStartDeclarationUseCase = useCase;
    this.#sessionFileCleaner = sessionFileCleaner;
  }

  async startNewApplication(req: Request, res: Response): Promise<void> {
    await this.#sessionFileCleaner.clearFormDataAndDeleteEvidenceFiles(req);
    res.redirect("/apply");
  }

  renderForm(req: Request, res: Response): void {
    const {
      locals: { csrfToken },
    } = res;

    const alreadyDeclared = req.session.applicationDeclaration === true;

    res.render("apply/application-declaration", {
      csrfToken,
      alreadyDeclared,
    });
  }

  processForm(req: Request, res: Response): void {
    const { "application-declaration-confirmation": declarationConfirmation } =
      req.body as ApplicationDeclarationFormData;
    const result = this.validateBeforeYouStartDeclarationUseCase.execute(
      declarationConfirmation,
    );

    if (result.status === "VALIDATION_FAILED") {
      const {
        locals: { csrfToken },
      } = res;

      res.render("apply/application-declaration", {
        csrfToken,
        errorSummaries: result.errorSummaries,
      });
      return;
    }
    req.session.applicationDeclaration = true;
    req.session.applicationReferenceNumber = undefined;
    req.session.applicationId = randomUUID();
    logger.logInfo({
      functionName: "application_declaration",
      message: "Application declaration submitted",
      request: req,
      extraContext: {
        event: "application_declaration_submitted",
      },
    });
    completeStepAndRedirect(
      req,
      res,
      "/apply/office-accounts",
      JOURNEY_TYPES.APPLY,
    );
  }
}
