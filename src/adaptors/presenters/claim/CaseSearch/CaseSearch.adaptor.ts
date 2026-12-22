import type { Request, Response } from "express";
import type { TypedRequestBody } from "#src/infrastructure/express/index.types.js";
import {
  getCaseSearchReference,
  type CaseSearchError,
  type CaseSearchFormData,
  type CaseSearchValidator,
} from "./CaseSearch.validator.js";
import { EMPTY_ARR_LENGTH } from "#src/infrastructure/locales/constants.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import type { SearchCasesPort } from "#src/ports/source/inquests-api/SearchCases.port.js";
import type { ListClaimsPort } from "#src/ports/source/inquests-api/ListClaims.port.js";
import { CaseSearchFormatter } from "./CaseSearch.formatter.js";
import { SearchCasesUseCase } from "#src/use-cases/claim/SearchCases.useCase.js";
import { SelectCaseUseCase } from "#src/use-cases/claim/SelectCase.useCase.js";
import { logger } from "#src/infrastructure/logging/logger.js";
import { saveSession } from "#src/infrastructure/express/session/sessionConcurrency.js";
import { completeStepAndRedirect } from "../../utils/journeyStepHelper.js";
import { JOURNEY_TYPES } from "#src/infrastructure/config/journeySequences.js";
import type { SessionHelper } from "#src/adaptors/presenters/utils/SessionHelper.js";

export class CaseSearchAdaptor {
  formValidator: CaseSearchValidator;
  formatter: CaseSearchFormatter;
  searchCasesUseCase: SearchCasesUseCase;
  selectCaseUseCase: SelectCaseUseCase;
  readonly #sessionHelper: SessionHelper;

  // eslint-disable-next-line @typescript-eslint/max-params -- ideally refactor to bundle ports and use cases in constructor
  constructor(
    formValidator: CaseSearchValidator,
    searchCasesPort: SearchCasesPort,
    listClaimsPort: ListClaimsPort,
    sessionHelper: SessionHelper,
    formatter: CaseSearchFormatter = new CaseSearchFormatter(),
    searchCasesUseCase: SearchCasesUseCase = new SearchCasesUseCase(
      searchCasesPort,
    ),
    selectCaseUseCase: SelectCaseUseCase = new SelectCaseUseCase(
      listClaimsPort,
    ),
  ) {
    this.formValidator = formValidator;
    this.formatter = formatter;
    this.searchCasesUseCase = searchCasesUseCase;
    this.selectCaseUseCase = selectCaseUseCase;
    this.#sessionHelper = sessionHelper;
  }

  renderForm(req: Request, res: Response): void {
    const {
      locals: { csrfToken },
    } = res;

    res.render("claim/case-search", {
      csrfToken,
    });
  }

  processForm(
    req: TypedRequestBody<Partial<CaseSearchFormData>>,
    res: Response,
  ): void {
    const {
      locals: { csrfToken },
    } = res;
    const laaReference = getCaseSearchReference(req.body);

    const errorSummaries: Partial<CaseSearchError> =
      this.formValidator.validateCaseSearch(req.body);

    if (Object.keys(errorSummaries).length > EMPTY_ARR_LENGTH) {
      logger.logWarn({
        functionName: "caseSearchAdaptor_processForm",
        message: "Case search form validation failed",
        extraContext: {
          event: "claim_case_search_validation_failed",
          laa_reference: laaReference,
        },
      });
      res.render("claim/case-search", {
        csrfToken,
        laaReference,
        errorSummaries,
      });
    } else {
      const claim = { ...req.session.claim, laaReference };
      req.session.claim = claim;
      completeStepAndRedirect(
        req as Request,
        res,
        "/claim/results",
        JOURNEY_TYPES.CLAIM,
      );
    }
  }

  async renderResults(req: Request, res: Response): Promise<void> {
    const { session } = req;
    const { claim, accessToken } = session;
    const laaReference = claim?.laaReference ?? "";
    const {
      locals: { csrfToken },
    } = res;

    const cases = await this.searchCasesUseCase.execute(
      laaReference,
      accessToken,
      "GRANTED",
    );

    session.claim = {
      ...session.claim,
      searchResults: this.formatter.formatSearchResults(cases),
    };
    // express-session can flush the response before its own save completes
    await saveSession(req);

    res.render("claim/case-search-results", {
      csrfToken,
      cases: this.formatter.formatCases(cases),
      errorSummaries:
        req.query.selectionError === "true"
          ? {
              selectionError: {
                text: t("forms.caseSearch.errors.SELECTION_FAILED"),
              },
            }
          : undefined,
    });
  }

  async selectCase(req: Request, res: Response): Promise<void> {
    const {
      params: { laaReference },
      session,
    } = req;
    const { claim, accessToken } = session;
    const selectedReference = String(laaReference);

    const result = await this.selectCaseUseCase.execute(
      selectedReference,
      claim?.searchResults ?? [],
      accessToken,
    );

    if (result.status === "NOT_FOUND") {
      logger.logWarn({
        functionName: "caseSearchAdaptor_selectCase",
        message:
          "Case selection failed because reference was not in cached results",
        request: req,
        extraContext: {
          event: "claim_case_selection_failed",
          reason: "INVALID_INPUT_STATE",
        },
      });
      completeStepAndRedirect(
        req,
        res,
        "/claim/results?selectionError=true",
        JOURNEY_TYPES.CLAIM,
      );
    } else if (result.status === "BLOCKED") {
      await this.#removeFilesFromPreviousCase(req, selectedReference);
      session.claim = {
        ...session.claim,
        laaReference: selectedReference,
        client: result.client,
        claimBlocked: true,
      };
      logger.logInfo({
        functionName: "caseSearchAdaptor_selectCase",
        message: "Claim submission blocked by an active final or nil bill",
        request: req,
        extraContext: {
          event: "claim_blocked",
          laa_reference: selectedReference,
        },
      });
      await saveSession(req);
      completeStepAndRedirect(
        req,
        res,
        "/claim/cannot-claim",
        JOURNEY_TYPES.CLAIM,
      );
    } else {
      await this.#removeFilesFromPreviousCase(req, selectedReference);
      session.claim = {
        ...session.claim,
        laaReference: selectedReference,
        officeId: result.officeId,
        client: result.client,
      };
      await saveSession(req);
      completeStepAndRedirect(req, res, "/claim/type", JOURNEY_TYPES.CLAIM);
    }
  }

  async #removeFilesFromPreviousCase(
    req: Request,
    selectedReference: string,
  ): Promise<void> {
    const previousReference = req.session.claim?.client?.laaReference;
    if (
      previousReference !== undefined &&
      previousReference !== selectedReference
    ) {
      await this.#sessionHelper.removeJourneyFiles(req, "CLAIM");
    }
  }
}
