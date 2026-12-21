import type { Request, Response } from "express";
import type { TypedRequestBody } from "#src/infrastructure/express/index.types.js";
import type {
  CounselNumberError,
  CounselNumberFormData,
  CounselNumberValidator,
} from "./CounselNumber.validator.js";
import {
  COUNSEL_NUMBER_ZERO,
  EMPTY_ARR_LENGTH,
} from "#src/infrastructure/locales/constants.js";
import { Formatter } from "#src/utils/Formatter.js";
import { CLAIM_PATHS } from "#src/infrastructure/express/routes/paths.js";
import { ClaimNavigationHelper } from "#src/adaptors/presenters/claim/ClaimNavigation.helper.js";
import { completeStepAndRedirect } from "../../utils/journeyStepHelper.js";
import { JOURNEY_TYPES } from "#src/infrastructure/config/journeySequences.js";

export class CounselNumberAdaptor {
  formValidator: CounselNumberValidator;
  navigationHelper: ClaimNavigationHelper;
  formatter: Formatter;

  constructor(
    formValidator: CounselNumberValidator,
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

    res.render("claim/counsel-number", {
      csrfToken,
      counselNumber: req.session.claim?.counselNumber,
      counselOptions: this.formatter.formatCounselNumberOptions(),
      backHref: this.navigationHelper.resolveBackHref(
        req,
        "/claim/upload-evidence",
      ),
    });
  }

  processForm(
    req: TypedRequestBody<Partial<CounselNumberFormData>>,
    res: Response,
  ): void {
    const {
      locals: { csrfToken },
    } = res;
    const {
      body: { "counsel-number": counselNumber },
    } = req;

    const errorSummaries: Partial<CounselNumberError> =
      this.formValidator.validateCounselNumber(req.body);

    if (Object.keys(errorSummaries).length > EMPTY_ARR_LENGTH) {
      res.render("claim/counsel-number", {
        csrfToken,
        counselNumber,
        counselOptions: this.formatter.formatCounselNumberOptions(),
        errorSummaries,
      });
    } else {
      const returnToCheckYourAnswers =
        this.navigationHelper.isReturningToCheckYourAnswers(req);
      const counselBillsPaid = req.session.claim?.counselBillsPaid;

      if (counselNumber === COUNSEL_NUMBER_ZERO) {
        req.session.claim = {
          ...req.session.claim,
          counselNumber,
          counselBillsPaid: undefined,
        };
        if (returnToCheckYourAnswers) {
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
      } else if (returnToCheckYourAnswers && counselBillsPaid === true) {
        req.session.claim = {
          ...req.session.claim,
          counselNumber,
        };
        this.navigationHelper.clearReturnToCheckYourAnswersFlag(req);
        completeStepAndRedirect(
          req as Request,
          res,
          CLAIM_PATHS.CHECK_YOUR_ANSWERS,
          JOURNEY_TYPES.CLAIM,
        );
      } else {
        req.session.claim = {
          ...req.session.claim,
          counselNumber,
        };
        completeStepAndRedirect(
          req as Request,
          res,
          "/claim/counsel-pay-confirmation",
          JOURNEY_TYPES.CLAIM,
        );
      }
    }
  }
}
