import type { Request, Response } from "express";
import type { TypedRequestBody } from "#src/infrastructure/express/index.types.js";
import type {
  CounselPayConfirmationError,
  CounselPayConfirmationFormData,
  CounselPayConfirmationValidator,
} from "./CounselPayConfirmation.validator.js";
import { EMPTY_ARR_LENGTH } from "#src/infrastructure/locales/constants.js";
import { CLAIM_PATHS } from "#src/infrastructure/express/routes/paths.js";
import { ClaimNavigationHelper } from "#src/adaptors/presenters/claim/ClaimNavigation.helper.js";
import { completeStepAndRedirect } from "../../utils/journeyStepHelper.js";
import { JOURNEY_TYPES } from "#src/infrastructure/config/journeySequences.js";

export class CounselPayConfirmationAdaptor {
  formValidator: CounselPayConfirmationValidator;
  navigationHelper: ClaimNavigationHelper;

  constructor(
    formValidator: CounselPayConfirmationValidator,
    navigationHelper: ClaimNavigationHelper = new ClaimNavigationHelper(),
  ) {
    this.formValidator = formValidator;
    this.navigationHelper = navigationHelper;
  }

  renderForm(req: Request, res: Response): void {
    const {
      locals: { csrfToken },
    } = res;

    this.navigationHelper.captureCheckYourAnswersEntry(req);

    res.render("claim/counsel-pay-confirmation", {
      csrfToken,
      counselBillsPaid: req.session.claim?.counselBillsPaid === true,
      backHref: this.navigationHelper.resolveBackHref(
        req,
        "/claim/number-of-counsel",
      ),
    });
  }

  processForm(
    req: TypedRequestBody<Partial<CounselPayConfirmationFormData>>,
    res: Response,
  ): void {
    const {
      locals: { csrfToken },
    } = res;

    const errorSummaries: Partial<CounselPayConfirmationError> =
      this.formValidator.validateConfirmation(req.body);

    if (Object.keys(errorSummaries).length > EMPTY_ARR_LENGTH) {
      res.render("claim/counsel-pay-confirmation", {
        csrfToken,
        counselBillsPaid: false,
        errorSummaries,
      });
    } else {
      req.session.claim = {
        ...req.session.claim,
        counselBillsPaid: true,
      };
      if (this.navigationHelper.isReturningToCheckYourAnswers(req)) {
        this.navigationHelper.clearReturnToCheckYourAnswersFlag(req);
        completeStepAndRedirect(
          req as Request,
          res,
          CLAIM_PATHS.CHECK_YOUR_ANSWERS,
          JOURNEY_TYPES.CLAIM,
        );
      } else {
        completeStepAndRedirect(
          req as Request,
          res,
          "/claim/last-working-date",
          JOURNEY_TYPES.CLAIM,
        );
      }
    }
  }
}
