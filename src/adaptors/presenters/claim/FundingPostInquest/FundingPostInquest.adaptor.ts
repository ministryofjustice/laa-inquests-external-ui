import type { Request, Response } from "express";
import type { TypedRequestBody } from "#src/infrastructure/express/index.types.js";
import type {
  FundingPostInquestError,
  FundingPostInquestFormData,
  FundingPostInquestValidator,
} from "./FundingPostInquest.validator.js";
import {
  EMPTY_ARR_LENGTH,
  FUNDING_POST_INQUEST_VALUE,
} from "#src/infrastructure/locales/constants.js";
import { Formatter } from "#src/utils/Formatter.js";
import { CLAIM_PATHS } from "#src/infrastructure/express/routes/paths.js";
import { ClaimNavigationHelper } from "#src/adaptors/presenters/claim/ClaimNavigation.helper.js";
import { completeStepAndRedirect } from "../../utils/journeyStepHelper.js";
import { JOURNEY_TYPES } from "#src/infrastructure/config/journeySequences.js";

export class FundingPostInquestAdaptor {
  formValidator: FundingPostInquestValidator;
  navigationHelper: ClaimNavigationHelper;
  formatter: Formatter;

  constructor(
    formValidator: FundingPostInquestValidator,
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

    res.render("claim/funding-post-inquest", {
      csrfToken,
      fundingPostInquest: req.session.claim?.fundingPostInquest,
      fundingOptions: this.formatter.formatFundingPostInquestOptions(),
      backHref: this.navigationHelper.resolveBackHref(
        req,
        "/claim/inquest-outcome",
      ),
    });
  }

  processForm(
    req: TypedRequestBody<Partial<FundingPostInquestFormData>>,
    res: Response,
  ): void {
    const {
      locals: { csrfToken },
    } = res;
    const {
      body: { "funding-post-inquest": fundingPostInquest },
    } = req;

    const errorSummaries: Partial<FundingPostInquestError> =
      this.formValidator.validateFunding(req.body);

    if (Object.keys(errorSummaries).length > EMPTY_ARR_LENGTH) {
      res.render("claim/funding-post-inquest", {
        csrfToken,
        fundingPostInquest,
        fundingOptions: this.formatter.formatFundingPostInquestOptions(),
        errorSummaries,
      });
      return;
    }

    req.session.claim = {
      ...req.session.claim,
      fundingPostInquest,
    };

    if (fundingPostInquest === FUNDING_POST_INQUEST_VALUE.NO) {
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
        "/claim/inquest-outcome-recovery",
        JOURNEY_TYPES.CLAIM,
      );
    }
  }
}
