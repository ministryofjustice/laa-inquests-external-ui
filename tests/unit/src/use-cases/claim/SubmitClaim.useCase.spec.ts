import { strict as assert } from "assert";
import { stubInterface, type StubbedInstance } from "ts-sinon";
import type { ClaimSubmitPort } from "#src/ports/source/inquests-api/SubmitClaim.port.js";
import { SubmitClaimUseCase } from "#src/use-cases/claim/SubmitClaim.useCase.js";
import { copyGroup, copy } from "#tests/unit/helpers/copy.js";

const TOTAL_CLAIM_ERROR = copyGroup("forms.totalClaim.errors");
const CLAIM_SUBMIT_ERROR = copyGroup("forms.claimSubmit.errors");

describe("SubmitClaimUseCase", () => {
  let claimSubmitPort: StubbedInstance<ClaimSubmitPort>;
  let useCase: SubmitClaimUseCase;

  const mockApiResponse = { claimReference: "INQC-TEST-0042" };

  beforeEach(() => {
    claimSubmitPort = stubInterface<ClaimSubmitPort>();
    claimSubmitPort.submitClaim.resolves({
      status: "CREATED",
      data: mockApiResponse,
    });
    useCase = new SubmitClaimUseCase(claimSubmitPort);
  });

  it("returns SUCCESS with claimReference when the API call succeeds", async () => {
    const result = await useCase.execute({
      laaReference: "1",
      claimType: "PAYMENT_ON_ACCOUNT",
      poaTypeId: "PROFIT_COST",
      claimantId: "test@provider.co.uk",
      accessToken: "access-token-123",
      zeroVatTotal: 0,
      netTotal: 1000,
      grossTotal: 1200,
      claimEvidenceIds: ["evidence-id-1"],
    });

    assert.equal(result.status, "SUCCESS");
    assert.equal(
      (result as { status: string; data: { claimReference: string } }).data
        .claimReference,
      "INQC-TEST-0042",
    );
  });

  it("calls submitClaim with the totals from input", async () => {
    await useCase.execute({
      laaReference: "1",
      claimType: "PAYMENT_ON_ACCOUNT",
      poaTypeId: "PROFIT_COST",
      claimantId: "test@provider.co.uk",
      accessToken: "access-token-123",
      zeroVatTotal: 25,
      netTotal: 1000,
      grossTotal: 1225,
      claimEvidenceIds: ["evidence-id-1"],
    });

    assert(claimSubmitPort.submitClaim.calledOnce);
    const [, body] = claimSubmitPort.submitClaim.getCall(0).args;
    assert.equal(body.totalProfitCostVatZero, 25);
    assert.equal(body.totalProfitCostNet, 1000);
    assert.equal(body.totalProfitCostGross, 1225);
  });

  it("calls submitClaim with the correct laaReference, claimType, poaTypeId and claimantId", async () => {
    await useCase.execute({
      laaReference: "99",
      claimType: "PAYMENT_ON_ACCOUNT",
      poaTypeId: "EXPERT_COST",
      claimantId: "solicitor@firm.co.uk",
      accessToken: "access-token-123",
      zeroVatTotal: 10,
      netTotal: 500,
      grossTotal: 610,
      claimEvidenceIds: ["evidence-id-1"],
    });

    assert(claimSubmitPort.submitClaim.calledOnce);
    const [laaRef, body, token] = claimSubmitPort.submitClaim.getCall(0).args;
    assert.equal(laaRef, "99");
    assert.equal(body.claimType, "PAYMENT_ON_ACCOUNT");
    assert.equal(body.poaTypeId, "EXPERT_COST");
    assert.equal(body.claimantId, "solicitor@firm.co.uk");
    assert.equal(body.totalProfitCostVatZero, 10);
    assert.equal(body.totalProfitCostNet, 500);
    assert.equal(body.totalProfitCostGross, 610);
    assert.equal(token, "access-token-123");
  });

  it("propagates the error when the port throws", async () => {
    const error = new Error("Network error");
    claimSubmitPort.submitClaim.rejects(error);

    await assert.rejects(
      useCase.execute({
        laaReference: "1",
        claimType: "PAYMENT_ON_ACCOUNT",
        poaTypeId: "PROFIT_COST",
        claimantId: "test@provider.co.uk",
        accessToken: "access-token-123",
        zeroVatTotal: 0,
        netTotal: 1000,
        grossTotal: 1200,
        claimEvidenceIds: ["evidence-id-1"],
      }),
      error,
    );
  });

  it("returns VALIDATION_FAILED with mapped error text when the port returns UNPROCESSABLE with a known error code", async () => {
    claimSubmitPort.submitClaim.resolves({
      status: "UNPROCESSABLE",
      errorCode: "NET_TOTAL_HIGHER_THAN_GROSS_TOTAL",
    });

    const result = await useCase.execute({
      laaReference: "1",
      claimType: "PAYMENT_ON_ACCOUNT",
      poaTypeId: "PROFIT_COST",
      claimantId: "test@provider.co.uk",
      accessToken: "access-token-123",
      zeroVatTotal: 0,
      netTotal: 1000,
      grossTotal: 1200,
      claimEvidenceIds: ["evidence-id-1"],
    });

    assert.equal(result.status, "VALIDATION_FAILED");
    assert.deepEqual(
      (
        result as {
          status: string;
          errorSummaries: { submitError: { text: string } };
        }
      ).errorSummaries,
      {
        submitError: {
          text: TOTAL_CLAIM_ERROR.NET_TOTAL_HIGHER_THAN_GROSS_TOTAL,
        },
      },
    );
  });

  it("returns VALIDATION_FAILED with fallback text when the port returns UNPROCESSABLE with an unknown error code", async () => {
    claimSubmitPort.submitClaim.resolves({
      status: "UNPROCESSABLE",
      errorCode: "UNKNOWN_CODE",
    });

    const result = await useCase.execute({
      laaReference: "1",
      claimType: "PAYMENT_ON_ACCOUNT",
      poaTypeId: "PROFIT_COST",
      claimantId: "test@provider.co.uk",
      accessToken: "access-token-123",
      zeroVatTotal: 0,
      netTotal: 1000,
      grossTotal: 1200,
      claimEvidenceIds: ["evidence-id-1"],
    });

    assert.equal(result.status, "VALIDATION_FAILED");
    assert.deepEqual(
      (
        result as {
          status: string;
          errorSummaries: { submitError: { text: string } };
        }
      ).errorSummaries,
      {
        submitError: {
          text: copy("forms.claimSubmit.errors.SUBMIT_CLAIM_FALLBACK"),
        },
      },
    );
  });

  it("returns VALIDATION_FAILED with 'Claim evidence is required' when the port returns UNPROCESSABLE with MISSING_CLAIM_EVIDENCE", async () => {
    claimSubmitPort.submitClaim.resolves({
      status: "UNPROCESSABLE",
      errorCode: "MISSING_CLAIM_EVIDENCE",
    });

    const result = await useCase.execute({
      laaReference: "1",
      claimType: "PAYMENT_ON_ACCOUNT",
      poaTypeId: "PROFIT_COST",
      claimantId: "test@provider.co.uk",
      accessToken: "access-token-123",
      zeroVatTotal: 0,
      netTotal: 1000,
      grossTotal: 1200,
      claimEvidenceIds: [],
    });

    assert.equal(result.status, "VALIDATION_FAILED");
    assert.deepEqual(
      (
        result as {
          status: string;
          errorSummaries: { submitError: { text: string } };
        }
      ).errorSummaries,
      {
        submitError: {
          text: CLAIM_SUBMIT_ERROR.MISSING_CLAIM_EVIDENCE,
        },
      },
    );
  });

  for (const errorCode of [
    "MISSING_COUNSEL_DETAILS",
    "COUNSEL_DETAILS_NOT_ALLOWED",
    "LAST_WORKING_DATE_IN_FUTURE",
  ] as const) {
    it(`returns VALIDATION_FAILED with mapped error text when the port returns UNPROCESSABLE with ${errorCode}`, async () => {
      claimSubmitPort.submitClaim.resolves({
        status: "UNPROCESSABLE",
        errorCode,
      });

      const result = await useCase.execute({
        laaReference: "1",
        claimType: "FINAL_BILL",
        poaTypeId: null,
        claimantId: "test@provider.co.uk",
        accessToken: "access-token-123",
        zeroVatTotal: null,
        netTotal: null,
        grossTotal: 1200,
        lastWorkingDate: "2026-03-05",
      });

      assert.equal(result.status, "VALIDATION_FAILED");
      assert.deepEqual(
        (
          result as {
            status: string;
            errorSummaries: { submitError: { text: string } };
          }
        ).errorSummaries,
        { submitError: { text: CLAIM_SUBMIT_ERROR[errorCode] } },
      );
      assert.notEqual(
        CLAIM_SUBMIT_ERROR[errorCode],
        CLAIM_SUBMIT_ERROR.SUBMIT_CLAIM_FALLBACK,
      );
    });
  }

  it("returns VALIDATION_FAILED with mapped error text when the port returns UNPROCESSABLE with APPLICATION_NOT_GRANTED", async () => {
    claimSubmitPort.submitClaim.resolves({
      status: "UNPROCESSABLE",
      errorCode: "APPLICATION_NOT_GRANTED",
    });

    const result = await useCase.execute({
      laaReference: "1",
      claimType: "PAYMENT_ON_ACCOUNT",
      poaTypeId: "PROFIT_COST",
      claimantId: "test@provider.co.uk",
      accessToken: "access-token-123",
      zeroVatTotal: 0,
      netTotal: 1000,
      grossTotal: 1200,
      claimEvidenceIds: ["evidence-id-1"],
    });

    assert.equal(result.status, "VALIDATION_FAILED");
    assert.deepEqual(
      (
        result as {
          status: string;
          errorSummaries: { submitError: { text: string } };
        }
      ).errorSummaries,
      {
        submitError: {
          text: CLAIM_SUBMIT_ERROR.APPLICATION_NOT_GRANTED,
        },
      },
    );
  });

  it("calls submitClaim with the claimEvidenceIds from input", async () => {
    await useCase.execute({
      laaReference: "1",
      claimType: "PAYMENT_ON_ACCOUNT",
      poaTypeId: "PROFIT_COST",
      claimantId: "test@provider.co.uk",
      accessToken: "access-token-123",
      zeroVatTotal: 0,
      netTotal: 1000,
      grossTotal: 1200,
      claimEvidenceIds: ["3fa85f64-5717-4562-b3fc-2c963f66afa6"],
    });

    assert(claimSubmitPort.submitClaim.calledOnce);
    const [, body] = claimSubmitPort.submitClaim.getCall(0).args;
    assert.deepEqual(body.claimEvidenceIds, [
      "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    ]);
  });

  it("forwards final bill specific fields to the submit port", async () => {
    await useCase.execute({
      laaReference: "1",
      claimType: "FINAL_BILL",
      poaTypeId: null,
      claimantId: "test@provider.co.uk",
      accessToken: "access-token-123",
      zeroVatTotal: null,
      netTotal: null,
      grossTotal: 1200,
      claimEvidenceIds: ["evidence-id-1"],
      inquestOutcomes: ["NATURAL_CAUSES"],
      claimCostTemplateFile: {
        claimCostTemplateFileId: "template-id-1",
        claimCostTemplateFileName: "cost-template.xlsx",
      },
      hasCounselBeenPaid: true,
      hasAlternativeFunding: false,
      hasRecoveryCostsAwarded: true,
      financialRecoveryPreviousPreCertificateCosts: 400,
      financialRecoveryCost: 100,
      financialRecoveryDamages: 200,
      financialRecoveryInterest: 300,
      payingParty: "Acme Ltd",
      numberOfCounselInstructed: "2",
      lastWorkingDate: "2026-03-05",
    });

    assert(claimSubmitPort.submitClaim.calledOnce);
    const [, body] = claimSubmitPort.submitClaim.getCall(0).args;
    assert.deepEqual(body.inquestOutcomes, ["NATURAL_CAUSES"]);
    assert.deepEqual(body.claimCostTemplateFile, {
      claimCostTemplateFileId: "template-id-1",
      claimCostTemplateFileName: "cost-template.xlsx",
    });
    assert.equal(body.hasCounselBeenPaid, true);
    assert.equal(body.hasAlternativeFunding, false);
    assert.equal(body.hasRecoveryCostsAwarded, true);
    assert.equal(body.financialRecoveryPreviousPreCertificateCosts, 400);
    assert.equal(body.financialRecoveryCost, 100);
    assert.equal(body.financialRecoveryDamages, 200);
    assert.equal(body.financialRecoveryInterest, 300);
    assert.equal(body.payingParty, "Acme Ltd");
    assert.equal(body.numberOfCounselInstructed, "2");
    assert.equal(body.lastWorkingDate, "2026-03-05");
  });

  it("returns SUCCESS with rejection reasons when the port returns REJECTED", async () => {
    claimSubmitPort.submitClaim.resolves({
      status: "REJECTED",
      data: {
        claimReference: "INQC-TEST-0042",
        rejectionReasons: [
          "MAX_POA_CLAIMS_EXCEEDED",
          "UNLISTED_REJECTION_REASON_CODE",
        ],
      },
    });

    const result = await useCase.execute({
      laaReference: "1",
      claimType: "PAYMENT_ON_ACCOUNT",
      poaTypeId: "PROFIT_COST",
      claimantId: "test@provider.co.uk",
      accessToken: "access-token-123",
      zeroVatTotal: 0,
      netTotal: 1000,
      grossTotal: 1200,
      claimEvidenceIds: ["evidence-id-1"],
    });

    assert.equal(result.status, "SUCCESS");
    assert.deepEqual(
      (
        result as {
          status: string;
          data: { claimReference: string; rejectionReasons: string[] };
        }
      ).data,
      {
        claimReference: "INQC-TEST-0042",
        rejectionReasons: [
          "MAX_POA_CLAIMS_EXCEEDED",
          "UNLISTED_REJECTION_REASON_CODE",
        ],
      },
    );
  });
});
