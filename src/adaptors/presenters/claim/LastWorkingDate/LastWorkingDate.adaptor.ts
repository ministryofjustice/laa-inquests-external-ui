import type { Request, Response } from "express";
import type { TypedRequestBody } from "#src/infrastructure/express/index.types.js";
import {
  NUMBER_OF_COUNSEL_ZERO,
  EMPTY_ARR_LENGTH,
} from "#src/infrastructure/locales/constants.js";
import type {
  LastWorkingDateFormData,
  LastWorkingDateValidator,
} from "#src/adaptors/presenters/claim/LastWorkingDate/LastWorkingDate.validator.js";
import { completeStepAndRedirect } from "../../utils/journeyStepHelper.js";
import { JOURNEY_TYPES } from "#src/infrastructure/config/journeySequences.js";
import { trimDatePart } from "#src/utils/dateFormatter.js";

export class LastWorkingDateAdaptor {
  readonly #formValidator: LastWorkingDateValidator;

  constructor(formValidator: LastWorkingDateValidator) {
    this.#formValidator = formValidator;
  }

  renderForm(req: Request, res: Response): void {
    const {
      locals: { csrfToken },
    } = res;

    if (req.query.from === "check-your-answers") {
      req.session.claim = {
        ...req.session.claim,
        returnToCheckYourAnswers: true,
      };
    }

    const backHref = this.#resolveBackHref(req);

    res.render("claim/last-working-date", {
      csrfToken,
      backHref,
      lastWorkingDate: {
        day: req.session.claim?.lastWorkingDateDay,
        month: req.session.claim?.lastWorkingDateMonth,
        year: req.session.claim?.lastWorkingDateYear,
      },
    });
  }

  processForm(
    req: TypedRequestBody<Partial<LastWorkingDateFormData>>,
    res: Response,
  ): void {
    const {
      locals: { csrfToken },
    } = res;

    const formBody: Partial<LastWorkingDateFormData> = {
      ...req.body,
      "last-working-date-day": trimDatePart(req.body["last-working-date-day"]),
      "last-working-date-month": trimDatePart(
        req.body["last-working-date-month"],
      ),
      "last-working-date-year": trimDatePart(
        req.body["last-working-date-year"],
      ),
    };
    const {
      "last-working-date-day": day,
      "last-working-date-month": month,
      "last-working-date-year": year,
    } = formBody;

    const errorSummaries =
      this.#formValidator.validateLastWorkingDate(formBody);

    if (Object.keys(errorSummaries).length > EMPTY_ARR_LENGTH) {
      const backHref = this.#resolveBackHref(req);

      res.render("claim/last-working-date", {
        csrfToken,
        backHref,
        errorSummaries,
        lastWorkingDate: { day, month, year },
      });
      return;
    }

    req.session.claim = {
      ...req.session.claim,
      lastWorkingDateDay: day,
      lastWorkingDateMonth: month,
      lastWorkingDateYear: year,
    };

    if (req.session.claim.returnToCheckYourAnswers === true) {
      completeStepAndRedirect(
        req as Request,
        res,
        "/claim/check-your-answers",
        JOURNEY_TYPES.CLAIM,
      );
    } else {
      completeStepAndRedirect(
        req as Request,
        res,
        "/claim/inquest-outcome",
        JOURNEY_TYPES.CLAIM,
      );
    }
  }

  #resolveBackHref(req: Pick<Request, "session">): string {
    if (req.session.claim?.returnToCheckYourAnswers === true) {
      return "/claim/check-your-answers";
    }
    if (req.session.claim?.numberOfCounsel === NUMBER_OF_COUNSEL_ZERO) {
      return "/claim/number-of-counsel";
    }
    return "/claim/counsel-pay-confirmation";
  }
}
