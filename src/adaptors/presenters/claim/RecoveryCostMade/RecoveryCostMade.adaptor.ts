import type { Request, Response } from "express";
import type { TypedRequestBody } from "#src/infrastructure/express/index.types.js";
import type {
  RecoveryCostMadeError,
  RecoveryCostMadeFormData,
  RecoveryCostMadeValidator,
} from "./RecoveryCostMade.validator.js";
import {
  EMPTY_ARR_LENGTH,
  RECOVERY_COST_VALUE,
} from "#src/infrastructure/locales/constants.js";
import { Formatter } from "#src/utils/Formatter.js";
import { ClaimNavigationHelper } from "#src/adaptors/presenters/claim/ClaimNavigation.helper.js";
import { completeStepAndRedirect } from "../../utils/journeyStepHelper.js";
import { JOURNEY_TYPES } from "#src/infrastructure/config/journeySequences.js";

export class RecoveryCostMadeAdaptor {
  formValidator: RecoveryCostMadeValidator;
  navigationHelper: ClaimNavigationHelper;
  formatter: Formatter;

  constructor(
    formValidator: RecoveryCostMadeValidator,
    navigationHelper: ClaimNavigationHelper = new ClaimNavigationHelper(),
    formatter: Formatter = new Formatter(),
  ) {
    this.formValidator = formValidator;
    this.navigationHelper = navigationHelper;
    this.formatter = formatter;
  }

  renderForm(req: Request, res: Response): void {
    const {
      locals: { csrfToken },
    } = res;

    this.navigationHelper.captureCheckYourAnswersEntry(req);

    res.render("claim/inquest-outcome-recovery", {
      csrfToken,
      recoveryCostMade: req.session.claim?.recoveryCostMade,
      recoveryOptions: this.formatter.formatRecoveryCostOptions(),
      backHref: this.navigationHelper.resolveBackHref(
        req,
        "/claim/funding-post-inquest",
      ),
    });
  }

  processForm(
    req: TypedRequestBody<Partial<RecoveryCostMadeFormData>>,
    res: Response,
  ): void {
    const {
      locals: { csrfToken },
    } = res;
    const {
      body: { "recovery-cost-made": recoveryCostMade },
    } = req;

    const errorSummaries: Partial<RecoveryCostMadeError> =
      this.formValidator.validateRecoveryCostMade(req.body);

    if (Object.keys(errorSummaries).length > EMPTY_ARR_LENGTH) {
      res.render("claim/inquest-outcome-recovery", {
        csrfToken,
        recoveryCostMade,
        recoveryOptions: this.formatter.formatRecoveryCostOptions(),
        errorSummaries,
      });
      return;
    }

    if (recoveryCostMade === RECOVERY_COST_VALUE.YES) {
      req.session.claim = {
        ...req.session.claim,
        recoveryCostMade,
        preCertificateCosts: undefined,
      };
      this.#markEditWhenReturning(req);
      completeStepAndRedirect(
        req as Request,
        res,
        "/claim/recovery-costs",
        JOURNEY_TYPES.CLAIM,
      );
      return;
    }

    req.session.claim = {
      ...req.session.claim,
      recoveryCostMade,
      recoveryCosts: undefined,
      recoveryDamages: undefined,
      recoveryInterest: undefined,
      recoveryPreCertificateCosts: undefined,
    };
    this.#markEditWhenReturning(req);
    completeStepAndRedirect(
      req as Request,
      res,
      "/claim/pre-cert-costs",
      JOURNEY_TYPES.CLAIM,
    );
  }

  // Keeps the return-to-check-your-answers trip routed via the dependent cost page.
  #markEditWhenReturning(req: Pick<Request, "session">): void {
    if (this.navigationHelper.isReturningToCheckYourAnswers(req)) {
      this.navigationHelper.markRecoveryCostMadeEdit(req);
    }
  }
}
