import type { Request, Response } from "express";
import {
  EMPTY_ARR_LENGTH,
  PROCEEDING_OPTIONS,
} from "#src/infrastructure/locales/constants.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import type { Proceeding } from "#src/infrastructure/express/session/index.types.js";
import type { TypedRequestBody } from "#src/infrastructure/express/index.types.js";
import type { ProceedingsFormData } from "../models/form.types.js";
import type { ProceedingsValidator } from "./Proceedings.validator.js";
import type { Formatter } from "#src/utils/Formatter.js";
import { completeStepAndRedirect } from "#src/adaptors/presenters/utils/journeyStepHelper.js";
import { JOURNEY_TYPES } from "#src/infrastructure/config/journeySequences.js";

// Names are looked up when needed so they always come from en.json
function proceedingsWithNames(): Proceeding[] {
  return PROCEEDING_OPTIONS.map((option) => ({
    ...option,
    proceedingName: t(
      `pages.apply.proceedings.options.${option.proceedingId}.name`,
    ),
  }));
}

export class ProceedingsAdaptor {
  formValidator: ProceedingsValidator;
  formatter: Formatter;

  constructor(formValidator: ProceedingsValidator, formatter: Formatter) {
    this.formValidator = formValidator;
    this.formatter = formatter;
  }
  renderProceedingSelectForm(req: Request, res: Response): void {
    const {
      locals: { csrfToken },
    } = res;

    this.#captureCheckYourAnswersEntry(req);

    res.render("apply/proceedings/add-proceedings", {
      csrfToken,
      proceedingOptions: this.formatter.formatOptionsIntoList(
        proceedingsWithNames(),
      ),
      proceedingOption: req.session.proceedingOption?.proceedingId ?? "",
      backHref: this.#resolveBackHref(req),
    });
  }

  processProceedingsForm(
    req: TypedRequestBody<Partial<ProceedingsFormData>>,
    res: Response,
  ): void {
    const {
      locals: { csrfToken },
    } = res;
    const {
      body: { "proceeding-option": proceedingOption },
    } = req;
    const proceedingErrors = this.formValidator.validateProceedingInput(
      req.body,
    );
    const selectedProceeding = proceedingsWithNames().find(
      (option) => option.proceedingId === proceedingOption,
    );

    if (
      Object.keys(proceedingErrors).length > EMPTY_ARR_LENGTH ||
      selectedProceeding === undefined
    ) {
      const renderOptions = {
        csrfToken,
        proceedingOptions: this.formatter.formatOptionsIntoList(
          proceedingsWithNames(),
        ),
        proceedingOption: req.session.proceedingOption?.proceedingId ?? "",
        errorSummaries: proceedingErrors,
      };

      res.render("apply/proceedings/add-proceedings", renderOptions);
    } else {
      req.session.proceedingOption = { ...selectedProceeding };
      req.session.selectedProceeding = selectedProceeding;

      let redirectUrl = "/apply/deceased-details/name";
      if (req.session.returnToApplyCheckYourAnswers === true) {
        req.session.returnToApplyCheckYourAnswers = undefined;
        redirectUrl = "/apply/check-your-answers";
      }

      completeStepAndRedirect(
        req as Request,
        res,
        redirectUrl,
        JOURNEY_TYPES.APPLY,
      );
    }
  }

  #captureCheckYourAnswersEntry(req: Request): void {
    if (req.query.from === "check-your-answers") {
      req.session.returnToApplyCheckYourAnswers = true;
    }
  }

  #resolveBackHref(req: Request): string {
    if (req.session.returnToApplyCheckYourAnswers === true) {
      return "/apply/check-your-answers";
    }

    return "/apply/client-details/correspondence-recipient";
  }
}
