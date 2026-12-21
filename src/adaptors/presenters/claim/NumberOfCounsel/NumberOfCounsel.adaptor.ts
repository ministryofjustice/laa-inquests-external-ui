import type { Request, Response } from "express";
import type { TypedRequestBody } from "#src/infrastructure/express/index.types.js";
import type {
  NumberOfCounselError,
  NumberOfCounselFormData,
  NumberOfCounselValidator,
} from "./NumberOfCounsel.validator.js";
import {
  NUMBER_OF_COUNSEL_ZERO,
  EMPTY_ARR_LENGTH,
} from "#src/infrastructure/locales/constants.js";
import { Formatter } from "#src/utils/Formatter.js";
import { CLAIM_PATHS } from "#src/infrastructure/express/routes/paths.js";
import { ClaimNavigationHelper } from "#src/adaptors/presenters/claim/ClaimNavigation.helper.js";
import { completeStepAndRedirect } from "../../utils/journeyStepHelper.js";
import { JOURNEY_TYPES } from "#src/infrastructure/config/journeySequences.js";

export class NumberOfCounselAdaptor {
  formValidator: NumberOfCounselValidator;
  navigationHelper: ClaimNavigationHelper;
  formatter: Formatter;

  constructor(
    formValidator: NumberOfCounselValidator,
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

    res.render("claim/number-of-counsel", {
      csrfToken,
      numberOfCounsel: req.session.claim?.numberOfCounsel,
      counselOptions: this.formatter.formatNumberOfCounselOptions(),
      backHref: this.navigationHelper.resolveBackHref(
        req,
        "/claim/upload-evidence",
      ),
    });
  }

  processForm(
    req: TypedRequestBody<Partial<NumberOfCounselFormData>>,
    res: Response,
  ): void {
    const {
      locals: { csrfToken },
    } = res;
    const {
      body: { "number-of-counsel": numberOfCounsel },
    } = req;

    const errorSummaries: Partial<NumberOfCounselError> =
      this.formValidator.validateNumberOfCounsel(req.body);

    if (Object.keys(errorSummaries).length > EMPTY_ARR_LENGTH) {
      res.render("claim/number-of-counsel", {
        csrfToken,
        numberOfCounsel,
        counselOptions: this.formatter.formatNumberOfCounselOptions(),
        errorSummaries,
      });
    } else {
      const returnToCheckYourAnswers =
        this.navigationHelper.isReturningToCheckYourAnswers(req);
      const counselBillsPaid = req.session.claim?.counselBillsPaid;

      if (numberOfCounsel === NUMBER_OF_COUNSEL_ZERO) {
        req.session.claim = {
          ...req.session.claim,
          numberOfCounsel,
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
          numberOfCounsel,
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
          numberOfCounsel,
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
