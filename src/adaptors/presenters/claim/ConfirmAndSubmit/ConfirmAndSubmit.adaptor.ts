/* eslint-disable complexity, max-lines, @typescript-eslint/no-unnecessary-boolean-literal-compare, @typescript-eslint/no-magic-numbers -- Final bill submission logic requires cross-field branching */
import type { Request, Response } from "express";
import type { ClaimSession } from "#src/infrastructure/express/session/index.types.js";
import {
  EMPTY_ARR_LENGTH,
  CLAIM_REJECTION_REASON_CODES,
  CLAIM_SUBMIT_ERROR_CODES,
  CLAIM_TYPE_VALUE,
  NUMBER_OF_COUNSEL_ZERO,
  FUNDING_POST_INQUEST_VALUE,
  MAX_MONETARY_INPUT_LENGTH,
  NIL_BILL_GROSS_TOTAL,
  RECOVERY_COST_VALUE,
  TOTAL_CLAIM_ERROR_CODES,
} from "#src/infrastructure/locales/constants.js";
import type { ClaimSubmitPort } from "#src/ports/source/inquests-api/SubmitClaim.port.js";
import type { Formatter } from "#src/utils/Formatter.js";
import { t } from "#src/infrastructure/express/middleware/nunjucks/i18nLoader.js";
import {
  SubmitClaimUseCase,
  type SubmitClaimInput,
} from "#src/use-cases/claim/SubmitClaim.useCase.js";
import { logger as appLogger } from "#src/infrastructure/logging/logger.js";
import { completeStepAndRedirect } from "../../utils/journeyStepHelper.js";
import type { SessionHelper } from "#src/adaptors/presenters/utils/SessionHelper.js";
import { JOURNEY_TYPES } from "#src/infrastructure/config/journeySequences.js";
import { formatDateISOYYYYMMDD } from "#src/utils/dateFormatter.js";

interface ConfirmAndSubmitUseCases {
  submitClaim: SubmitClaimUseCase;
}

export class ConfirmAndSubmitAdaptor {
  formatter: Formatter;
  submitClaimUseCase: SubmitClaimUseCase;
  readonly #sessionHelper: SessionHelper;

  constructor(
    formatter: Formatter,
    claimSubmitPort: ClaimSubmitPort,
    sessionHelper: SessionHelper,
    useCases?: Partial<ConfirmAndSubmitUseCases>,
  ) {
    this.formatter = formatter;
    this.#sessionHelper = sessionHelper;
    this.submitClaimUseCase =
      useCases?.submitClaim ?? new SubmitClaimUseCase(claimSubmitPort);
  }

  renderForm(req: Request, res: Response): void {
    res.render("claim/check-your-answers", {
      csrfToken: res.locals.csrfToken,
      ...this.#buildRenderData(req),
    });
  }

  async processForm(req: Request, res: Response): Promise<void> {
    const caseReference = req.session.claim?.caseReference;

    if (caseReference === undefined || caseReference === "") {
      appLogger.logWarn({
        functionName: "confirm_and_submit_presenter",
        message: "Claim submission blocked because case reference was missing",
        request: req,
        extraContext: {
          event: "claim_submit_blocked",
          reason: "INVALID_INPUT_STATE",
        },
      });
      completeStepAndRedirect(req, res, "/claim", JOURNEY_TYPES.CLAIM);
    } else {
      const submitClaimInput = this.#buildSubmitClaimInput(req, caseReference);
      const result = await this.submitClaimUseCase.execute(submitClaimInput);

      if (result.status === "VALIDATION_FAILED") {
        this.#renderValidationErrors(req, res, result.errorCode);
      } else {
        await this.#handleSuccessfulSubmission(
          req,
          res,
          submitClaimInput,
          result.data,
        );
      }
    }
  }

  #renderValidationErrors(
    req: Request,
    res: Response,
    errorCode: string,
  ): void {
    res.render("claim/check-your-answers", {
      csrfToken: res.locals.csrfToken,
      ...this.#buildRenderData(req),
      errorSummaries: {
        submitError: { text: this.#resolveSubmitErrorText(errorCode) },
      },
    });
  }

  #resolveSubmitErrorText(errorCode: string): string {
    if (TOTAL_CLAIM_ERROR_CODES.some((code) => code === errorCode)) {
      return t(`forms.totalClaim.errors.${errorCode}`, {
        max: MAX_MONETARY_INPUT_LENGTH,
      });
    } else if (CLAIM_SUBMIT_ERROR_CODES.some((code) => code === errorCode)) {
      return t(`forms.claimSubmit.errors.${errorCode}`);
    } else {
      return t("forms.claimSubmit.errors.SUBMIT_CLAIM_FALLBACK");
    }
  }

  async #handleSuccessfulSubmission(
    req: Request,
    res: Response,
    submitClaimInput: SubmitClaimInput,
    data: { claimReference: string; rejectionReasons?: string[] } | undefined,
  ): Promise<void> {
    const { session } = req;
    appLogger.logInfo({
      functionName: "confirm_and_submit_presenter",
      message: "Claim submitted",
      request: req,
      extraContext: {
        event: "claim_submitted",
        claim_reference: data?.claimReference,
      },
    });
    const { claimType } = submitClaimInput;
    await this.#sessionHelper.clearFormData(req, {
      keepFileIds: this.#submittedFileIds(submitClaimInput),
    });
    session.claimReferenceNumber = data?.claimReference ?? "";
    session.claimRejectionReasons = data?.rejectionReasons;
    session.submittedClaimType = claimType;
    const hasRejectionReasons =
      (data?.rejectionReasons?.length ?? EMPTY_ARR_LENGTH) > EMPTY_ARR_LENGTH;

    if (hasRejectionReasons) {
      completeStepAndRedirect(
        req,
        res,
        "/claim/confirmation/reject",
        JOURNEY_TYPES.CLAIM,
      );
    } else {
      completeStepAndRedirect(
        req,
        res,
        "/claim/confirmation/success",
        JOURNEY_TYPES.CLAIM,
      );
    }
  }

  #submittedFileIds({
    claimEvidenceIds,
    claimCostTemplateFile,
  }: SubmitClaimInput): string[] {
    return [
      ...(claimEvidenceIds ?? []),
      ...(claimCostTemplateFile === null || claimCostTemplateFile === undefined
        ? []
        : [claimCostTemplateFile.claimCostTemplateFileId]),
    ];
  }

  #buildSubmitClaimInput(
    req: Request,
    caseReference: string,
  ): SubmitClaimInput {
    const { session } = req;
    const { claim = {}, providerEmail = "", accessToken } = session;
    const {
      type = "",
      subtype,
      zeroVatTotal,
      netTotal,
      grossTotal,
      evidenceFiles,
      claimCostTemplate,
    } = claim;

    const isPoa = type === CLAIM_TYPE_VALUE.PAYMENT_ON_ACCOUNT;
    const isNilBill = this.#isNilBill(claim);
    const isFinalOrNilBill =
      type === CLAIM_TYPE_VALUE.FINAL_BILL ||
      type === CLAIM_TYPE_VALUE.NIL_BILL;
    const parsedGrossTotal = this.#parseAmount(grossTotal);
    const claimType = isNilBill ? CLAIM_TYPE_VALUE.NIL_BILL : type;

    return {
      laaReference: caseReference,
      claimType,
      poaTypeId: isPoa ? (subtype ?? null) : undefined,
      claimantId: providerEmail,
      accessToken,
      zeroVatTotal: isFinalOrNilBill
        ? undefined
        : this.#parseAmount(zeroVatTotal),
      netTotal: isFinalOrNilBill ? undefined : this.#parseAmount(netTotal),
      grossTotal: parsedGrossTotal,
      claimEvidenceIds: isNilBill
        ? undefined
        : (evidenceFiles ?? []).map((file) => file.id),
      claimCostTemplateFile: isNilBill
        ? undefined
        : isFinalOrNilBill && claimCostTemplate !== undefined
          ? {
              claimCostTemplateFileId: claimCostTemplate.costTemplateId,
              claimCostTemplateFileName: claimCostTemplate.costTemplateFilename,
            }
          : null,
      ...this.#buildFinalBillFields(claim, isFinalOrNilBill, isNilBill),
    };
  }

  #buildFinalBillFields(
    claim: Partial<ClaimSession>,
    isFinalOrNilBill: boolean,
    isNilBill: boolean,
  ): Pick<
    SubmitClaimInput,
    | "inquestOutcomes"
    | "hasCounselBeenPaid"
    | "hasAlternativeFunding"
    | "hasRecoveryCostsAwarded"
    | "financialRecoveryPreviousPreCertificateCosts"
    | "financialRecoveryCost"
    | "financialRecoveryDamages"
    | "financialRecoveryInterest"
    | "payingParty"
    | "numberOfCounselInstructed"
    | "lastWorkingDate"
  > {
    if (!isFinalOrNilBill) {
      return {
        inquestOutcomes: undefined,
        hasCounselBeenPaid: null,
        hasAlternativeFunding: null,
        hasRecoveryCostsAwarded: null,
        financialRecoveryPreviousPreCertificateCosts: null,
        financialRecoveryCost: null,
        financialRecoveryDamages: null,
        financialRecoveryInterest: null,
        payingParty: null,
        numberOfCounselInstructed: null,
        lastWorkingDate: null,
      };
    }

    const hasRecoveryCostsAwarded =
      this.#mapHasRecoveryCostsAwarded(claim.recoveryCostMade) ?? false;
    const NO_RECOVERY_AMOUNT = 0;

    return {
      inquestOutcomes: claim.inquestOutcomes,
      hasCounselBeenPaid: isNilBill
        ? undefined
        : (this.#mapHasCounselBeenPaid(
            claim.numberOfCounsel,
            claim.counselBillsPaid,
          ) ?? false),
      hasAlternativeFunding:
        this.#mapHasAlternativeFunding(claim.fundingPostInquest) ?? false,
      hasRecoveryCostsAwarded,
      financialRecoveryPreviousPreCertificateCosts:
        this.#parseAmount(
          hasRecoveryCostsAwarded === true
            ? claim.recoveryPreCertificateCosts
            : claim.preCertificateCosts,
        ) ?? NO_RECOVERY_AMOUNT,
      financialRecoveryCost:
        hasRecoveryCostsAwarded === true
          ? this.#parseAmount(claim.recoveryCosts)
          : NO_RECOVERY_AMOUNT,
      financialRecoveryDamages:
        hasRecoveryCostsAwarded === true
          ? this.#parseAmount(claim.recoveryDamages)
          : NO_RECOVERY_AMOUNT,
      financialRecoveryInterest:
        hasRecoveryCostsAwarded === true
          ? this.#parseAmount(claim.recoveryInterest)
          : NO_RECOVERY_AMOUNT,
      payingParty: this.#normaliseText(claim.payingParty) ?? "",
      numberOfCounselInstructed: isNilBill
        ? undefined
        : (this.#mapNumberOfCounselForApi(claim.numberOfCounsel) ?? "0"),
      lastWorkingDate: isNilBill ? null : this.#lastWorkingDateForApi(claim),
    };
  }

  #lastWorkingDateForApi(claim: Partial<ClaimSession>): string | null {
    const { lastWorkingDateDay, lastWorkingDateMonth, lastWorkingDateYear } =
      claim;
    if (
      typeof lastWorkingDateDay !== "string" ||
      typeof lastWorkingDateMonth !== "string" ||
      typeof lastWorkingDateYear !== "string"
    ) {
      return null;
    }
    return formatDateISOYYYYMMDD(
      lastWorkingDateYear,
      lastWorkingDateMonth,
      lastWorkingDateDay,
    );
  }

  #parseAmount(value: string | undefined): number | null {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  #normaliseText(value: string | undefined): string | null {
    if (typeof value !== "string") {
      return null;
    }
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  #mapNumberOfCounselForApi(
    numberOfCounsel: string | undefined,
  ): string | null {
    if (typeof numberOfCounsel !== "string") {
      return null;
    }

    if (numberOfCounsel === "6_OR_MORE") {
      return "MORE_THAN_6";
    }

    return numberOfCounsel;
  }

  #mapHasCounselBeenPaid(
    numberOfCounsel: string | undefined,
    counselBillsPaid: boolean | undefined,
  ): boolean | null {
    if (numberOfCounsel === NUMBER_OF_COUNSEL_ZERO) {
      return false;
    }
    if (typeof counselBillsPaid === "boolean") {
      return counselBillsPaid;
    }
    return null;
  }

  #mapHasAlternativeFunding(
    fundingPostInquest: string | undefined,
  ): boolean | null {
    if (fundingPostInquest === FUNDING_POST_INQUEST_VALUE.YES) {
      return true;
    }
    if (
      fundingPostInquest === FUNDING_POST_INQUEST_VALUE.NO ||
      fundingPostInquest === FUNDING_POST_INQUEST_VALUE.DONT_KNOW
    ) {
      return false;
    }
    return null;
  }

  #mapHasRecoveryCostsAwarded(
    recoveryCostMade: string | undefined,
  ): boolean | null {
    if (recoveryCostMade === RECOVERY_COST_VALUE.YES) {
      return true;
    }
    if (
      recoveryCostMade === RECOVERY_COST_VALUE.NO ||
      recoveryCostMade === RECOVERY_COST_VALUE.DONT_KNOW
    ) {
      return false;
    }
    return null;
  }

  #buildRenderData(req: Request): Record<string, unknown> {
    const {
      session: { claim },
    } = req;
    const isFinalBill = claim?.type === CLAIM_TYPE_VALUE.FINAL_BILL;
    const isNilBill = this.#isNilBill(claim);
    return {
      isFinalBill,
      isNilBill,
      caseDetails: this.#buildCaseDetails(claim),
      claimDetails: {
        claimType: this.formatter.formatClaimType(claim?.type),
        claimSubtype: this.formatter.formatClaimSubtype(claim?.subtype),
      },
      cost: this.#buildCostDetails(claim),
      evidence: {
        uploadedFiles: (claim?.evidenceFiles ?? []).map((file) => ({
          id: file.id,
          name: file.fileName,
          type: this.#fileType(file.fileName),
          fileSize: this.formatter.formatFileSize(file.fileSize),
        })),
      },
      counsel: this.#buildCounselDetails(claim, isNilBill),
      costTemplateFile: this.#buildCostTemplateFile(claim),
      inquestDetails: this.#buildInquestDetails(claim),
    };
  }

  #isNilBill(claim?: ClaimSession): boolean {
    return (
      claim?.type === CLAIM_TYPE_VALUE.FINAL_BILL &&
      this.#parseAmount(claim.grossTotal) === NIL_BILL_GROSS_TOTAL
    );
  }

  #buildCostTemplateFile(
    claim?: ClaimSession,
  ): { id: string; name: string; type: string; fileSize: string } | undefined {
    const template = claim?.claimCostTemplate;
    if (claim?.type !== CLAIM_TYPE_VALUE.FINAL_BILL || template === undefined) {
      return undefined;
    }

    return {
      id: template.costTemplateId,
      name: template.costTemplateFilename,
      type: this.#fileType(template.costTemplateFilename),
      fileSize: this.formatter.formatFileSize(template.costTemplateFileSize),
    };
  }

  #buildCounselDetails(
    claim?: ClaimSession,
    isNilBill = false,
  ): {
    show: boolean;
    hasCounsel: boolean;
    numberOfCounsel: string;
    counselPaid: string;
    lastWorkingDate: string;
  } {
    const show = claim?.type === CLAIM_TYPE_VALUE.FINAL_BILL && !isNilBill;
    const numberOfCounsel = claim?.numberOfCounsel;
    const hasCounsel =
      show &&
      typeof numberOfCounsel === "string" &&
      numberOfCounsel !== NUMBER_OF_COUNSEL_ZERO;
    return {
      show,
      hasCounsel,
      numberOfCounsel: this.#numberOfCounselLabel(numberOfCounsel),
      counselPaid: t(
        claim?.counselBillsPaid === true ? "common.yes" : "common.no",
      ),
      lastWorkingDate: this.#formatLastWorkingDate(
        claim?.lastWorkingDateDay,
        claim?.lastWorkingDateMonth,
        claim?.lastWorkingDateYear,
      ),
    };
  }

  #numberOfCounselLabel(value?: string): string {
    return this.formatter.formatNumberOfCounsel(value);
  }

  #buildInquestDetails(claim?: ClaimSession): {
    inquestOutcomes: string;
    funding: string;
    recoveryCostMade: string;
    recoveryCosts: string;
    recoveryDamages: string;
    recoveryInterest: string;
    recoveryPreCertificateCosts: string;
    preCertificateCosts: string;
    showPreCertificateCosts: boolean;
    showFinancialRecoveryCosts: boolean;
    payingParty: string;
    showRecovery: boolean;
  } {
    const fundingPostInquest = claim?.fundingPostInquest;
    return {
      inquestOutcomes: this.#buildInquestOutcomeLabels(claim),
      funding: this.formatter.formatYesNoDontKnow(fundingPostInquest),
      recoveryCostMade: this.formatter.formatYesNoDontKnow(
        claim?.recoveryCostMade,
      ),
      recoveryCosts: this.formatter.formatCurrency(claim?.recoveryCosts),
      recoveryDamages: this.formatter.formatCurrency(claim?.recoveryDamages),
      recoveryInterest: this.formatter.formatCurrency(claim?.recoveryInterest),
      recoveryPreCertificateCosts: this.formatter.formatCurrency(
        claim?.recoveryPreCertificateCosts,
      ),
      preCertificateCosts: this.formatter.formatCurrency(
        claim?.preCertificateCosts,
      ),
      showPreCertificateCosts: this.#hasPreCertificateCosts(claim),
      showFinancialRecoveryCosts: this.#recoveryCostWasMade(claim),
      payingParty: claim?.payingParty ?? "",
      showRecovery: this.#showRecovery(fundingPostInquest),
    };
  }

  #hasPreCertificateCosts(claim?: ClaimSession): boolean {
    const value = claim?.preCertificateCosts;
    return typeof value === "string" && value !== "";
  }

  #recoveryCostWasMade(claim?: ClaimSession): boolean {
    return claim?.recoveryCostMade === RECOVERY_COST_VALUE.YES;
  }

  #buildInquestOutcomeLabels(claim?: ClaimSession): string {
    const outcomes = claim?.inquestOutcomes ?? [];
    return outcomes
      .map((value) => this.formatter.formatInquestOutcome(value))
      .join(", ");
  }

  #showRecovery(fundingPostInquest?: string): boolean {
    return (
      fundingPostInquest === FUNDING_POST_INQUEST_VALUE.YES ||
      fundingPostInquest === FUNDING_POST_INQUEST_VALUE.DONT_KNOW
    );
  }

  #formatLastWorkingDate(day?: string, month?: string, year?: string): string {
    if (
      typeof day !== "string" ||
      typeof month !== "string" ||
      typeof year !== "string"
    ) {
      return "";
    }
    return `${day}/${month}/${year}`;
  }

  #fileType(fileName: string): string {
    const [fileType] = /(?<=\.)[^.]+$/v.exec(fileName) ?? [];
    return typeof fileType === "string" ? fileType.toUpperCase() : "";
  }

  renderConfirmSuccess(req: Request, res: Response): void {
    const {
      locals: { csrfToken },
    } = res;
    const {
      session: { claimReferenceNumber, submittedClaimType },
    } = req;

    res.render("claim/confirm-success", {
      csrfToken,
      claimReferenceNumber,
      claimTypeHeading: this.#claimTypeHeading(submittedClaimType),
    });
  }

  renderConfirmReject(req: Request, res: Response): void {
    const {
      locals: { csrfToken },
    } = res;

    const rejectionReasonDescriptions = (
      req.session.claimRejectionReasons ?? []
    ).map((reason) =>
      CLAIM_REJECTION_REASON_CODES.some((code) => code === reason)
        ? t(`pages.claim.confirmReject.reasons.${reason}`)
        : reason,
    );

    res.render("claim/confirm-reject", {
      csrfToken,
      rejectionReasonDescriptions,
      claimTypeHeading: this.#claimTypeHeading(req.session.submittedClaimType),
    });
  }

  #claimTypeHeading(submittedClaimType?: string): string {
    const type =
      submittedClaimType === CLAIM_TYPE_VALUE.PAYMENT_ON_ACCOUNT
        ? CLAIM_TYPE_VALUE.PAYMENT_ON_ACCOUNT
        : CLAIM_TYPE_VALUE.FINAL_BILL;
    return t(`pages.claim.claimType.headingLabels.${type}`);
  }

  #buildCaseDetails(claim?: ClaimSession): {
    caseReference: string;
    clientFirstName: string;
    clientLastName: string;
    clientDateOfBirth: string;
  } {
    const client = claim?.client;
    return {
      caseReference: claim?.caseReference ?? "",
      clientFirstName: client?.clientFirstName ?? "",
      clientLastName: client?.clientLastName ?? "",
      clientDateOfBirth: client?.dateOfBirth ?? "",
    };
  }

  #buildCostDetails(claim?: ClaimSession): {
    zeroVatTotal: string;
    netTotal: string;
    grossTotal: string;
    changeHref: string;
  } {
    return {
      zeroVatTotal: this.#formatMoneyOrNone(claim?.zeroVatTotal),
      netTotal: this.#formatMoneyOrNone(claim?.netTotal),
      grossTotal: this.#formatMoneyOrNone(claim?.grossTotal),
      changeHref: "/claim/total-cost?from=check-your-answers",
    };
  }

  #formatMoneyOrNone(inputValue: string | undefined): string {
    const formattedCurrency = this.formatter.formatCurrency(inputValue);

    if (formattedCurrency === "") {
      return t("pages.claim.checkYourAnswers.none");
    } else {
      return formattedCurrency;
    }
  }
}
