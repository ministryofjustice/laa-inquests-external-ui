import type { ClaimSubmitPort } from "#src/ports/source/inquests-api/SubmitClaim.port.js";

export interface SubmitClaimInput {
  laaReference: string;
  claimType: string;
  poaTypeId: string | null | undefined;
  claimantId: string;
  accessToken: string | undefined;
  zeroVatTotal: number | null | undefined;
  netTotal: number | null | undefined;
  grossTotal: number | null;
  claimEvidenceIds?: string[];
  inquestOutcomes?: string[];
  claimCostTemplateFile?: {
    claimCostTemplateFileId: string;
    claimCostTemplateFileName: string;
  } | null;
  hasCounselBeenPaid?: boolean | null;
  hasAlternativeFunding?: boolean | null;
  hasRecoveryCostsAwarded?: boolean | null;
  financialRecoveryPreviousPreCertificateCosts?: number | null;
  financialRecoveryCost?: number | null;
  financialRecoveryDamages?: number | null;
  financialRecoveryInterest?: number | null;
  payingParty?: string | null;
  numberOfCounselInstructed?: string | null;
  lastWorkingDate?: string | null;
}

interface SubmitClaimSuccess {
  claimReference: string;
  rejectionReasons?: string[];
}

export const UNKNOWN_SUBMIT_CLAIM_ERROR_CODE = "UNKNOWN";

export type SubmitClaimResult =
  | { status: "SUCCESS"; data: SubmitClaimSuccess }
  | { status: "VALIDATION_FAILED"; errorCode: string };

export class SubmitClaimUseCase {
  constructor(private readonly claimSubmitPort: ClaimSubmitPort) {}

  async execute(input: SubmitClaimInput): Promise<SubmitClaimResult> {
    const result = await this.claimSubmitPort.submitClaim(
      input.laaReference,
      {
        claimType: input.claimType,
        totalProfitCostVatZero: input.zeroVatTotal,
        totalProfitCostNet: input.netTotal,
        totalProfitCostGross: input.grossTotal,
        poaTypeId: input.poaTypeId,
        claimantId: input.claimantId,
        claimEvidenceIds: input.claimEvidenceIds,
        inquestOutcomes: input.inquestOutcomes,
        claimCostTemplateFile: input.claimCostTemplateFile,
        hasCounselBeenPaid: input.hasCounselBeenPaid,
        hasAlternativeFunding: input.hasAlternativeFunding,
        hasRecoveryCostsAwarded: input.hasRecoveryCostsAwarded,
        financialRecoveryPreviousPreCertificateCosts:
          input.financialRecoveryPreviousPreCertificateCosts,
        financialRecoveryCost: input.financialRecoveryCost,
        financialRecoveryDamages: input.financialRecoveryDamages,
        financialRecoveryInterest: input.financialRecoveryInterest,
        payingParty: input.payingParty,
        numberOfCounselInstructed: input.numberOfCounselInstructed,
        lastWorkingDate: input.lastWorkingDate,
      },
      input.accessToken,
    );

    if (result.status === "UNPROCESSABLE") {
      return {
        status: "VALIDATION_FAILED",
        errorCode:
          result.errorCode === ""
            ? UNKNOWN_SUBMIT_CLAIM_ERROR_CODE
            : result.errorCode,
      };
    } else if (result.status === "REJECTED") {
      return {
        status: "SUCCESS",
        data: {
          claimReference: result.data.claimReference,
          rejectionReasons: result.data.rejectionReasons,
        },
      };
    } else {
      return {
        status: "SUCCESS",
        data: { claimReference: result.data.claimReference },
      };
    }
  }
}
