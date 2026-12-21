import { strict as assert } from "assert";
import { stubInterface, type StubbedInstance } from "ts-sinon";
import type { Request, Response } from "express";
import { ConfirmAndSubmitAdaptor } from "#src/adaptors/presenters/claim/ConfirmAndSubmit/ConfirmAndSubmit.adaptor.js";
import { copy } from "#tests/unit/helpers/copy.js";
import type { ClaimSubmitPort } from "#src/ports/source/inquests-api/SubmitClaim.port.js";
import { Formatter } from "#src/utils/Formatter.js";
import {
  SubmitClaimUseCase,
  UNKNOWN_SUBMIT_CLAIM_ERROR_CODE,
} from "#src/use-cases/claim/SubmitClaim.useCase.js";
import { MAX_MONETARY_INPUT_LENGTH } from "#src/infrastructure/locales/constants.js";
import type { SessionHelper } from "#src/adaptors/presenters/utils/SessionHelper.js";

describe("ConfirmAndSubmit adaptor", () => {
  let claimSubmitPort: StubbedInstance<ClaimSubmitPort>;
  let submitClaimUseCase: StubbedInstance<SubmitClaimUseCase>;
  let formatter: Formatter;
  let sessionHelper: StubbedInstance<SessionHelper>;

  beforeEach(() => {
    sessionHelper = stubInterface<SessionHelper>();
    claimSubmitPort = stubInterface<ClaimSubmitPort>();
    submitClaimUseCase = stubInterface<SubmitClaimUseCase>();
    formatter = new Formatter();
  });
  describe("renderForm", () => {
    it("renders the confirm and submit view", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };

      adaptor.renderForm(requestStub, responseStub);

      assert.equal(responseStub.render.callCount, 1);
      const renderArgs = responseStub.render.getCall(0).args;
      assert.equal(renderArgs[0], "claim/check-your-answers");
      const viewModel = renderArgs[1] as unknown as Record<string, unknown>;
      assert.equal(viewModel.csrfToken, "test-token");
    });

    it("maps the case reference and claim answers from the session", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {
        caseReference: "ABC-12345",
        client: {
          reference: "ABC-12345",
          clientName: "Jane Smith",
          clientFirstName: "Jane",
          clientLastName: "Smith",
          dateOfBirth: "01/01/2000",
        },
        type: "PAYMENT_ON_ACCOUNT",
        subtype: "EXPERT_COST",
      };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, Record<string, unknown>>;

      assert.equal(viewModel.caseDetails.caseReference, "ABC-12345");
      assert.equal(viewModel.caseDetails.clientFirstName, "Jane");
      assert.equal(viewModel.caseDetails.clientLastName, "Smith");
      assert.equal(viewModel.caseDetails.clientDateOfBirth, "01/01/2000");
      assert.equal(
        viewModel.claimDetails.claimType,
        copy("pages.claim.claimType.options.PAYMENT_ON_ACCOUNT"),
      );
      assert.equal(
        viewModel.claimDetails.claimSubtype,
        copy("pages.claim.claimType.claimSubtype.options.EXPERT_COST"),
      );
    });

    it("falls back to empty strings when the claim answers are not in the session", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, Record<string, unknown>>;

      assert.equal(viewModel.caseDetails.caseReference, "");
      assert.equal(viewModel.caseDetails.clientFirstName, "");
      assert.equal(viewModel.caseDetails.clientLastName, "");
      assert.equal(viewModel.caseDetails.clientDateOfBirth, "");
      assert.equal(viewModel.claimDetails.claimType, "");
      assert.equal(viewModel.claimDetails.claimSubtype, "");
    });

    it("maps session cost values into formatted cost details", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {
        zeroVatTotal: "10",
        netTotal: "1000",
        grossTotal: "1200",
      };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, Record<string, unknown>>;

      assert.equal(viewModel.cost.zeroVatTotal, "£10.00");
      assert.equal(viewModel.cost.netTotal, "£1,000.00");
      assert.equal(viewModel.cost.grossTotal, "£1,200.00");
    });

    it("returns None for cost details when session cost values are missing", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, Record<string, unknown>>;

      assert.equal(
        viewModel.cost.zeroVatTotal,
        copy("pages.claim.checkYourAnswers.none"),
      );
      assert.equal(
        viewModel.cost.netTotal,
        copy("pages.claim.checkYourAnswers.none"),
      );
      assert.equal(
        viewModel.cost.grossTotal,
        copy("pages.claim.checkYourAnswers.none"),
      );
      assert.deepEqual(viewModel.evidence.uploadedFiles, []);
    });

    it("does not show the counsel section when the claim is not a final bill", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {
        type: "NIL_BILL",
        numberOfCounsel: "2",
        counselBillsPaid: true,
      };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, Record<string, unknown>>;

      assert.equal(viewModel.counsel.show, false);
      assert.equal(viewModel.isFinalBill, false);
    });

    it("does not show the counsel section and flags isNilBill when the final bill gross total is £0", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {
        type: "FINAL_BILL",
        grossTotal: "0",
        numberOfCounsel: "2",
        counselBillsPaid: true,
      };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, Record<string, unknown>>;

      assert.equal(viewModel.isNilBill, true);
      assert.equal(viewModel.isFinalBill, true);
      assert.equal(viewModel.counsel.show, false);
    });

    it("shows the counsel section with paid details when the claim is a final bill with counsel", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {
        type: "FINAL_BILL",
        numberOfCounsel: "2",
        counselBillsPaid: true,
      };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, Record<string, unknown>>;

      assert.equal(viewModel.counsel.show, true);
      assert.equal(viewModel.counsel.hasCounsel, true);
      assert.equal(viewModel.counsel.numberOfCounsel, "2");
      assert.equal(viewModel.counsel.counselPaid, copy("common.yes"));
      assert.equal(viewModel.isFinalBill, true);
    });

    it("shows the counsel section without a paid row when a final bill has zero counsel", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {
        type: "FINAL_BILL",
        numberOfCounsel: "0",
      };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, Record<string, unknown>>;

      assert.equal(viewModel.counsel.show, true);
      assert.equal(viewModel.counsel.hasCounsel, false);
      assert.equal(viewModel.counsel.numberOfCounsel, "0");
    });

    it("maps the 6 or more counsel value to a friendly label", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {
        type: "FINAL_BILL",
        numberOfCounsel: "6_OR_MORE",
        counselBillsPaid: true,
      };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, Record<string, unknown>>;

      assert.equal(viewModel.counsel.numberOfCounsel, "6 or more");
    });

    it("maps uploaded evidence files from the session to view model rows", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {
        evidenceFiles: [
          { id: "evidence-id-1", fileName: "report.pdf", fileSize: 2048 },
          { id: "evidence-id-2", fileName: "photo.PNG" },
        ],
      };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, Record<string, unknown>>;

      assert.deepEqual(viewModel.evidence.uploadedFiles, [
        {
          id: "evidence-id-1",
          name: "report.pdf",
          type: "PDF",
          fileSize: "2KB",
        },
        {
          id: "evidence-id-2",
          name: "photo.PNG",
          type: "PNG",
          fileSize: "",
        },
      ]);
    });

    it("returns undefined costTemplateFile when no claim cost template is in session", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, Record<string, unknown>>;

      assert.equal(viewModel.costTemplateFile, undefined);
    });

    it("omits the claim cost template from the POA summary", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {
        type: "PAYMENT_ON_ACCOUNT",
        subtype: "EXPERT_COST",
        claimCostTemplate: {
          costTemplateId: "template-id-1",
          costTemplateFilename: "cost-template.xlsx",
          costTemplateFileSize: 4096,
        },
      };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, Record<string, unknown>>;

      assert.equal(viewModel.costTemplateFile, undefined);
    });

    it("maps the uploaded claim cost template from session to a view model row", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {
        type: "FINAL_BILL",
        claimCostTemplate: {
          costTemplateId: "template-id-1",
          costTemplateFilename: "cost-template.xlsx",
          costTemplateFileSize: 4096,
        },
      };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, Record<string, unknown>>;

      assert.deepEqual(viewModel.costTemplateFile, {
        id: "template-id-1",
        name: "cost-template.xlsx",
        type: "XLSX",
        fileSize: "4KB",
      });
    });
  });

  describe("inquest details", () => {
    it("maps the inquest outcomes and funding label into the view model", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {
        inquestOutcomes: ["ACCIDENT_OR_MISADVENTURE"],
        fundingPostInquest: "NO",
      };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, Record<string, unknown>>;

      assert.equal(
        viewModel.inquestDetails.inquestOutcomes,
        "Accident or misadventure",
      );
      assert.equal(viewModel.inquestDetails.funding, copy("common.no"));
      assert.equal(viewModel.inquestDetails.showRecovery, false);
    });

    it("shows the recovery details with labels and formatted amounts when funding is Yes", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {
        fundingPostInquest: "YES",
        recoveryCostMade: "YES",
        recoveryCosts: "100",
        recoveryDamages: "200",
        recoveryInterest: "300",
        recoveryPreCertificateCosts: "400",
        payingParty: "Acme Ltd",
      };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, Record<string, unknown>>;

      assert.equal(viewModel.inquestDetails.showRecovery, true);
      assert.equal(viewModel.inquestDetails.funding, copy("common.yes"));
      assert.equal(
        viewModel.inquestDetails.recoveryCostMade,
        copy("common.yes"),
      );
      assert.equal(viewModel.inquestDetails.recoveryCosts, "£100.00");
      assert.equal(viewModel.inquestDetails.recoveryDamages, "£200.00");
      assert.equal(viewModel.inquestDetails.recoveryInterest, "£300.00");
      assert.equal(
        viewModel.inquestDetails.recoveryPreCertificateCosts,
        "£400.00",
      );
      assert.equal(viewModel.inquestDetails.showFinancialRecoveryCosts, true);
      assert.equal(viewModel.inquestDetails.showPreCertificateCosts, false);
      assert.equal(viewModel.inquestDetails.payingParty, "Acme Ltd");
    });

    it("shows the pre-certificate costs and hides the financial recovery costs when recovery cost has not been made", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {
        fundingPostInquest: "YES",
        recoveryCostMade: "NO",
        preCertificateCosts: "400",
        payingParty: "Acme Ltd",
      };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, Record<string, unknown>>;

      assert.equal(viewModel.inquestDetails.showRecovery, true);
      assert.equal(
        viewModel.inquestDetails.recoveryCostMade,
        copy("common.no"),
      );
      assert.equal(viewModel.inquestDetails.preCertificateCosts, "£400.00");
      assert.equal(viewModel.inquestDetails.showPreCertificateCosts, true);
      assert.equal(viewModel.inquestDetails.showFinancialRecoveryCosts, false);
    });

    it("shows the recovery details when funding is Don't know", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claim = {
        fundingPostInquest: "DONT_KNOW",
      };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, Record<string, unknown>>;

      assert.equal(viewModel.inquestDetails.showRecovery, true);
      assert.equal(viewModel.inquestDetails.funding, "Don't know");
    });

    it("falls back to empty strings when the inquest answers are not in the session", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();

      responseStub.locals = { csrfToken: "test-token" };

      adaptor.renderForm(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0)
        .args[1] as unknown as Record<string, Record<string, unknown>>;

      assert.equal(viewModel.inquestDetails.funding, "");
      assert.equal(viewModel.inquestDetails.recoveryCostMade, "");
      assert.equal(viewModel.inquestDetails.payingParty, "");
      assert.equal(viewModel.inquestDetails.showRecovery, false);
      assert.equal(viewModel.inquestDetails.showPreCertificateCosts, false);
      assert.equal(viewModel.inquestDetails.showFinancialRecoveryCosts, false);
    });
  });

  describe("processForm", () => {
    it("calls the submit claim use case with session data", async () => {
      submitClaimUseCase.execute.resolves({
        status: "SUCCESS",
        data: { claimReference: "INQC-TEST-0099" },
      });
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
        {
          submitClaim: submitClaimUseCase,
        },
      );

      const responseStub = stubInterface<Response>();
      responseStub.status.returns(responseStub);
      const requestStub = stubInterface<Request>();
      requestStub.session.claim = {
        caseReference: "1",
        type: "PAYMENT_ON_ACCOUNT",
        subtype: "PROFIT_COST",
        zeroVatTotal: "10",
        netTotal: "1000",
        grossTotal: "1210",
        evidenceFiles: [
          { id: "evidence-id-1", fileName: "a.pdf" },
          { id: "evidence-id-2", fileName: "b.pdf" },
        ],
      };
      requestStub.session.providerEmail = "solicitor@firm.co.uk";
      requestStub.session.accessToken = "my-token";

      await adaptor.processForm(requestStub, responseStub);

      assert(submitClaimUseCase.execute.calledOnce);
      const [input] = submitClaimUseCase.execute.getCall(0).args;
      assert.equal(input.laaReference, "1");
      assert.equal(input.claimType, "PAYMENT_ON_ACCOUNT");
      assert.equal(input.poaTypeId, "PROFIT_COST");
      assert.equal(input.claimantId, "solicitor@firm.co.uk");
      assert.equal(input.accessToken, "my-token");
      assert.equal(input.zeroVatTotal, 10);
      assert.equal(input.netTotal, 1000);
      assert.equal(input.grossTotal, 1210);
      assert.deepEqual(input.claimEvidenceIds, [
        "evidence-id-1",
        "evidence-id-2",
      ]);
      assert.equal(input.hasCounselBeenPaid, null);
      assert.equal(input.hasAlternativeFunding, null);
      assert.equal(input.hasRecoveryCostsAwarded, null);
      assert.equal(input.financialRecoveryPreviousPreCertificateCosts, null);
      assert.equal(input.financialRecoveryCost, null);
      assert.equal(input.financialRecoveryDamages, null);
      assert.equal(input.financialRecoveryInterest, null);
      assert.equal(input.payingParty, null);
      assert.equal(input.numberOfCounselInstructed, null);
      assert.equal(input.lastWorkingDate, null);
    });

    it("maps final bill fields into submit payload and keeps evidence ids separate from cost template", async () => {
      submitClaimUseCase.execute.resolves({
        status: "SUCCESS",
        data: { claimReference: "INQC-TEST-0099" },
      });
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
        {
          submitClaim: submitClaimUseCase,
        },
      );

      const responseStub = stubInterface<Response>();
      responseStub.status.returns(responseStub);
      const requestStub = stubInterface<Request>();
      requestStub.session.claim = {
        caseReference: "1",
        type: "FINAL_BILL",
        zeroVatTotal: "0",
        netTotal: "",
        grossTotal: "1200",
        evidenceFiles: [{ id: "evidence-id-1", fileName: "a.pdf" }],
        claimCostTemplate: {
          costTemplateId: "template-id-1",
          costTemplateFilename: "cost-template.xlsx",
        },
        inquestOutcomes: ["NATURAL_CAUSES"],
        numberOfCounsel: "6_OR_MORE",
        counselBillsPaid: true,
        fundingPostInquest: "YES",
        recoveryCostMade: "YES",
        recoveryCosts: "100",
        recoveryDamages: "200",
        recoveryInterest: "300",
        recoveryPreCertificateCosts: "400",
        payingParty: "Acme Ltd",
        lastWorkingDateDay: "5",
        lastWorkingDateMonth: "3",
        lastWorkingDateYear: "2026",
      };
      requestStub.session.providerEmail = "test@provider.co.uk";

      await adaptor.processForm(requestStub, responseStub);

      const [input] = submitClaimUseCase.execute.getCall(0).args;
      assert.equal(input.claimType, "FINAL_BILL");
      assert.equal(input.poaTypeId, undefined);
      assert.equal(input.zeroVatTotal, undefined);
      assert.equal(input.netTotal, undefined);
      assert.equal(input.grossTotal, 1200);
      assert.deepEqual(input.claimEvidenceIds, ["evidence-id-1"]);
      assert.deepEqual(input.inquestOutcomes, ["NATURAL_CAUSES"]);
      assert.deepEqual(input.claimCostTemplateFile, {
        claimCostTemplateFileId: "template-id-1",
        claimCostTemplateFileName: "cost-template.xlsx",
      });
      assert.equal(input.hasCounselBeenPaid, true);
      assert.equal(input.hasAlternativeFunding, true);
      assert.equal(input.hasRecoveryCostsAwarded, true);
      assert.equal(input.financialRecoveryPreviousPreCertificateCosts, 400);
      assert.equal(input.financialRecoveryCost, 100);
      assert.equal(input.financialRecoveryDamages, 200);
      assert.equal(input.financialRecoveryInterest, 300);
      assert.equal(input.payingParty, "Acme Ltd");
      assert.equal(input.numberOfCounselInstructed, "MORE_THAN_6");
      assert.equal(input.lastWorkingDate, "2026-03-05");
    });

    it("sends a null last working date when a final bill has no last working date in the session", async () => {
      submitClaimUseCase.execute.resolves({
        status: "SUCCESS",
        data: { claimReference: "INQC-TEST-0099" },
      });
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
        {
          submitClaim: submitClaimUseCase,
        },
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      requestStub.session.claim = {
        caseReference: "1",
        type: "FINAL_BILL",
        grossTotal: "500",
        numberOfCounsel: "2",
        counselBillsPaid: true,
        fundingPostInquest: "NO",
        inquestOutcomes: ["NATURAL_CAUSES"],
        lastWorkingDateDay: "5",
        lastWorkingDateMonth: "3",
      };

      await adaptor.processForm(requestStub, responseStub);

      const [input] = submitClaimUseCase.execute.getCall(0).args;
      assert.equal(input.lastWorkingDate, null);
    });

    it("excludes leftover POA cost values when submitting a final bill", async () => {
      submitClaimUseCase.execute.resolves({
        status: "SUCCESS",
        data: { claimReference: "INQC-TEST-0099" },
      });
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
        {
          submitClaim: submitClaimUseCase,
        },
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      requestStub.session.claim = {
        caseReference: "1",
        type: "FINAL_BILL",
        zeroVatTotal: "10",
        netTotal: "1000",
        grossTotal: "500",
        evidenceFiles: [{ id: "e1", fileName: "a.pdf" }],
        numberOfCounsel: "2",
        counselBillsPaid: true,
        fundingPostInquest: "NO",
        inquestOutcomes: ["NATURAL_CAUSES"],
      };

      await adaptor.processForm(requestStub, responseStub);

      const [input] = submitClaimUseCase.execute.getCall(0).args;
      assert.equal(input.zeroVatTotal, undefined);
      assert.equal(input.netTotal, undefined);
      assert.equal(input.grossTotal, 500);
      assert.equal(input.claimCostTemplateFile, null);
    });

    it("classifies a final bill as NIL_BILL and omits POA and evidence fields when the gross total entered is £0", async () => {
      submitClaimUseCase.execute.resolves({
        status: "SUCCESS",
        data: { claimReference: "INQC-TEST-0099" },
      });
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
        {
          submitClaim: submitClaimUseCase,
        },
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      requestStub.session.claim = {
        caseReference: "1",
        type: "FINAL_BILL",
        grossTotal: "0",
        inquestOutcomes: ["NATURAL_CAUSES"],
        fundingPostInquest: "NO",
        lastWorkingDateDay: "5",
        lastWorkingDateMonth: "3",
        lastWorkingDateYear: "2026",
      };

      await adaptor.processForm(requestStub, responseStub);

      const [input] = submitClaimUseCase.execute.getCall(0).args;
      assert.equal(input.claimType, "NIL_BILL");
      assert.equal(input.poaTypeId, undefined);
      assert.equal(input.zeroVatTotal, undefined);
      assert.equal(input.netTotal, undefined);
      assert.equal(input.grossTotal, 0);
      assert.equal(input.claimCostTemplateFile, undefined);
      assert.equal(input.claimEvidenceIds, undefined);
      assert.equal(input.hasCounselBeenPaid, undefined);
      assert.equal(input.numberOfCounselInstructed, undefined);
      assert.equal(input.lastWorkingDate, null);
    });

    it("defaults hasRecoveryCostsAwarded to false when funding is NO and recovery was never asked", async () => {
      submitClaimUseCase.execute.resolves({
        status: "SUCCESS",
        data: { claimReference: "INQC-TEST-0099" },
      });
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
        {
          submitClaim: submitClaimUseCase,
        },
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      requestStub.session.claim = {
        caseReference: "1",
        type: "FINAL_BILL",
        grossTotal: "500",
        evidenceFiles: [{ id: "e1", fileName: "a.pdf" }],
        numberOfCounsel: "2",
        counselBillsPaid: true,
        fundingPostInquest: "NO",
        inquestOutcomes: ["NATURAL_CAUSES"],
      };

      await adaptor.processForm(requestStub, responseStub);

      const [input] = submitClaimUseCase.execute.getCall(0).args;
      assert.equal(input.hasAlternativeFunding, false);
      assert.equal(input.hasRecoveryCostsAwarded, false);
      assert.equal(input.financialRecoveryPreviousPreCertificateCosts, 0);
      assert.equal(input.financialRecoveryCost, 0);
      assert.equal(input.financialRecoveryDamages, 0);
      assert.equal(input.financialRecoveryInterest, 0);
      assert.equal(input.payingParty, "");
      assert.equal(input.numberOfCounselInstructed, "2");
    });

    it("defaults claimEvidenceIds to an empty array when no evidence files are in session", async () => {
      submitClaimUseCase.execute.resolves({
        status: "SUCCESS",
        data: { claimReference: "INQC-TEST-0099" },
      });
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
        {
          submitClaim: submitClaimUseCase,
        },
      );

      const responseStub = stubInterface<Response>();
      responseStub.status.returns(responseStub);
      const requestStub = stubInterface<Request>();
      requestStub.session.claim = {
        caseReference: "1",
        type: "PAYMENT_ON_ACCOUNT",
        subtype: "PROFIT_COST",
      };

      await adaptor.processForm(requestStub, responseStub);

      assert(submitClaimUseCase.execute.calledOnce);
      const [input] = submitClaimUseCase.execute.getCall(0).args;
      assert.deepEqual(input.claimEvidenceIds, []);
    });

    it("defaults poaTypeId to null when no subtype is in session", async () => {
      submitClaimUseCase.execute.resolves({
        status: "SUCCESS",
        data: { claimReference: "INQC-TEST-0099" },
      });
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
        {
          submitClaim: submitClaimUseCase,
        },
      );

      const responseStub = stubInterface<Response>();
      responseStub.status.returns(responseStub);
      const requestStub = stubInterface<Request>();
      requestStub.session.claim = {
        caseReference: "1",
        type: "PAYMENT_ON_ACCOUNT",
      };

      await adaptor.processForm(requestStub, responseStub);

      assert(submitClaimUseCase.execute.calledOnce);
      const [input] = submitClaimUseCase.execute.getCall(0).args;
      assert.equal(input.poaTypeId, null);
    });

    it("stores the claimReferenceNumber in the session and redirects to the confirmation page on success", async () => {
      submitClaimUseCase.execute.resolves({
        status: "SUCCESS",
        data: { claimReference: "INQC-TEST-0042" },
      });
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
        {
          submitClaim: submitClaimUseCase,
        },
      );

      const responseStub = stubInterface<Response>();
      responseStub.status.returns(responseStub);
      const requestStub = stubInterface<Request>();
      requestStub.session.claim = {
        caseReference: "1",
        type: "PAYMENT_ON_ACCOUNT",
        subtype: "PROFIT_COST",
        zeroVatTotal: "0",
        netTotal: "1000",
        grossTotal: "1200",
      };
      requestStub.session.providerEmail = "test@provider.co.uk";
      requestStub.session.accessToken = "my-token";

      await adaptor.processForm(requestStub, responseStub);

      assert.equal(requestStub.session.claimReferenceNumber, "INQC-TEST-0042");
      assert.equal(responseStub.redirect.callCount, 1);
      const [redirectUrl] = responseStub.redirect.getCall(0).args;
      assert.equal(redirectUrl, "/claim/confirmation/success");
      assert.equal(requestStub.session.lastCompletedStepIndex, 18);
      assert.equal(responseStub.render.callCount, 0);
    });

    it("redirects to the rejected confirmation page when submission succeeds with rejection reasons", async () => {
      submitClaimUseCase.execute.resolves({
        status: "SUCCESS",
        data: {
          claimReference: "INQC-TEST-0042",
          rejectionReasons: ["MAX_POA_CLAIMS_EXCEEDED"],
        },
      });
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
        {
          submitClaim: submitClaimUseCase,
        },
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      requestStub.session.claim = {
        caseReference: "1",
        type: "PAYMENT_ON_ACCOUNT",
        subtype: "PROFIT_COST",
      };

      await adaptor.processForm(requestStub, responseStub);

      assert.equal(requestStub.session.claimReferenceNumber, "INQC-TEST-0042");
      assert.deepEqual(requestStub.session.claimRejectionReasons, [
        "MAX_POA_CLAIMS_EXCEEDED",
      ]);
      assert.equal(responseStub.redirect.callCount, 1);
      const [redirectUrl] = responseStub.redirect.getCall(0).args;
      assert.equal(redirectUrl, "/claim/confirmation/reject");
      assert.equal(requestStub.session.lastCompletedStepIndex, 19);
    });

    [
      {
        description:
          "a payment on account keeps its evidence and deletes a claim cost template left over from changing the claim type",
        claim: {
          type: "PAYMENT_ON_ACCOUNT",
          subtype: "PROFIT_COST",
          grossTotal: "1200",
        },
        expectedKeepFileIds: ["evidence-id-1"],
      },
      {
        description: "a final bill keeps its evidence and cost template",
        claim: { type: "FINAL_BILL", grossTotal: "1200" },
        expectedKeepFileIds: ["evidence-id-1", "template-id-1"],
      },
      {
        description:
          "a nil bill deletes every upload because none are submitted",
        claim: { type: "FINAL_BILL", grossTotal: "0" },
        expectedKeepFileIds: [],
      },
    ].forEach(({ description, claim, expectedKeepFileIds }) => {
      it(`clears the claim after submitting, and ${description}`, async () => {
        submitClaimUseCase.execute.resolves({
          status: "SUCCESS",
          data: { claimReference: "INQC-TEST-0042" },
        });
        const adaptor = new ConfirmAndSubmitAdaptor(
          formatter,
          claimSubmitPort,
          sessionHelper,
          {
            submitClaim: submitClaimUseCase,
          },
        );
        const requestStub = stubInterface<Request>();
        requestStub.session.claim = {
          caseReference: "1",
          ...claim,
          evidenceFiles: [{ id: "evidence-id-1", fileName: "a.pdf" }],
          claimCostTemplate: {
            costTemplateId: "template-id-1",
            costTemplateFilename: "cost-template.xlsx",
          },
        };

        await adaptor.processForm(requestStub, stubInterface<Response>());

        assert.ok(
          sessionHelper.clearFormData.calledOnceWithExactly(requestStub, {
            keepFileIds: expectedKeepFileIds,
          }),
        );
      });
    });

    it("keeps the claim reference, rejection reasons and submitted claim type for the confirmation pages after clearing the claim", async () => {
      submitClaimUseCase.execute.resolves({
        status: "SUCCESS",
        data: {
          claimReference: "INQC-TEST-0042",
          rejectionReasons: ["MAX_POA_CLAIMS_EXCEEDED"],
        },
      });
      sessionHelper.clearFormData.callsFake(async (req: Request) => {
        req.session.claim = undefined;
        req.session.claimReferenceNumber = undefined;
        req.session.claimRejectionReasons = undefined;
        req.session.submittedClaimType = undefined;
        await Promise.resolve();
      });
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
        {
          submitClaim: submitClaimUseCase,
        },
      );
      const requestStub = stubInterface<Request>();
      requestStub.session.claim = {
        caseReference: "1",
        type: "FINAL_BILL",
        grossTotal: "0",
      };

      await adaptor.processForm(requestStub, stubInterface<Response>());

      assert.equal(requestStub.session.claim, undefined);
      assert.equal(requestStub.session.claimReferenceNumber, "INQC-TEST-0042");
      assert.deepEqual(requestStub.session.claimRejectionReasons, [
        "MAX_POA_CLAIMS_EXCEEDED",
      ]);
      assert.equal(requestStub.session.submittedClaimType, "NIL_BILL");
    });

    it("does not clear the claim or delete any uploads when the submission fails validation, because the provider is still in the journey", async () => {
      submitClaimUseCase.execute.resolves({
        status: "VALIDATION_FAILED",
        errorCode: "MISSING_CLAIM_EVIDENCE",
      });
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
        {
          submitClaim: submitClaimUseCase,
        },
      );
      const responseStub = stubInterface<Response>();
      responseStub.locals = { csrfToken: "test-token" };
      const requestStub = stubInterface<Request>();
      requestStub.session.claim = { caseReference: "1" };

      await adaptor.processForm(requestStub, responseStub);

      assert.equal(sessionHelper.clearFormData.callCount, 0);
    });

    describe("when the use case returns VALIDATION_FAILED", () => {
      const renderWithErrorCode = async (
        errorCode: string,
      ): Promise<{ submitError: { text: string } } | undefined> => {
        submitClaimUseCase.execute.resolves({
          status: "VALIDATION_FAILED",
          errorCode,
        });
        const adaptor = new ConfirmAndSubmitAdaptor(
          formatter,
          claimSubmitPort,
          sessionHelper,
          { submitClaim: submitClaimUseCase },
        );

        const responseStub = stubInterface<Response>();
        responseStub.locals = { csrfToken: "test-token" };
        const requestStub = stubInterface<Request>();
        requestStub.session.claim = { caseReference: "1" };

        await adaptor.processForm(requestStub, responseStub);

        assert.equal(responseStub.render.callCount, 1);
        const renderArgs = responseStub.render.getCall(0).args;
        assert.equal(renderArgs[0], "claim/check-your-answers");
        assert.equal(responseStub.redirect.callCount, 0);
        return (
          renderArgs[1] as unknown as {
            errorSummaries?: { submitError: { text: string } };
          }
        ).errorSummaries;
      };

      for (const errorCode of [
        "MISSING_TOTAL_CLAIM_COST",
        "INVALID_ZERO_VAT_TOTAL",
        "INVALID_NET_TOTAL",
        "INVALID_GROSS_TOTAL",
        "MISSING_GROSS_TOTAL_WHEN_NET_ENTERED",
        "PROFIT_COST_MIXED_VAT",
        "NET_TOTAL_HIGHER_THAN_GROSS_TOTAL",
        "MISSING_FINAL_BILL_GROSS_TOTAL",
        "INVALID_FINAL_BILL_GROSS_TOTAL",
      ]) {
        it(`renders the totalClaim copy for ${errorCode}`, async () => {
          assert.deepEqual(await renderWithErrorCode(errorCode), {
            submitError: {
              text: copy(`forms.totalClaim.errors.${errorCode}`),
            },
          });
        });
      }

      for (const errorCode of [
        "ZERO_VAT_TOTAL_TOO_LONG",
        "NET_TOTAL_TOO_LONG",
        "GROSS_TOTAL_TOO_LONG",
        "FINAL_BILL_GROSS_TOTAL_TOO_LONG",
      ]) {
        it(`renders the totalClaim copy for ${errorCode} with the maximum length`, async () => {
          assert.deepEqual(await renderWithErrorCode(errorCode), {
            submitError: {
              text: copy(`forms.totalClaim.errors.${errorCode}`, {
                max: MAX_MONETARY_INPUT_LENGTH,
              }),
            },
          });
        });
      }

      for (const errorCode of [
        "MISSING_CLAIM_EVIDENCE",
        "APPLICATION_NOT_GRANTED",
        "MISSING_INQUEST_OUTCOMES",
        "INQUEST_OUTCOMES_NOT_ALLOWED",
        "MISSING_COST_TEMPLATE_FILE",
        "COST_TEMPLATE_FILE_NOT_ALLOWED",
        "MISSING_FINAL_BILL_DETAILS",
        "FINAL_BILL_DETAILS_NOT_ALLOWED",
        "MISSING_COUNSEL_DETAILS",
        "COUNSEL_DETAILS_NOT_ALLOWED",
        "LAST_WORKING_DATE_IN_FUTURE",
      ]) {
        it(`renders the claimSubmit copy for ${errorCode}`, async () => {
          assert.deepEqual(await renderWithErrorCode(errorCode), {
            submitError: {
              text: copy(`forms.claimSubmit.errors.${errorCode}`),
            },
          });
        });
      }

      for (const errorCode of [
        "NEGATIVE_NET_COST",
        "ACTIVE_FINAL_BILL_EXISTS",
        "PROVIDER_OFFICE_ID_MISMATCH",
        "SOME_FUTURE_API_CODE",
        "",
        UNKNOWN_SUBMIT_CLAIM_ERROR_CODE,
      ]) {
        it(`renders the fallback copy for the unmapped code "${errorCode}"`, async () => {
          assert.deepEqual(await renderWithErrorCode(errorCode), {
            submitError: {
              text: copy("forms.claimSubmit.errors.SUBMIT_CLAIM_FALLBACK"),
            },
          });
        });
      }
    });

    it("propagates errors thrown by the use case", async () => {
      const error = new Error("submit failed");
      submitClaimUseCase.execute.rejects(error);
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
        {
          submitClaim: submitClaimUseCase,
        },
      );

      const responseStub = stubInterface<Response>();
      responseStub.status.returns(responseStub);
      const requestStub = stubInterface<Request>();
      requestStub.session.claim = {
        caseReference: "1",
        type: "PAYMENT_ON_ACCOUNT",
        subtype: "PROFIT_COST",
      };

      await assert.rejects(
        adaptor.processForm(requestStub, responseStub),
        error,
      );

      assert.equal(responseStub.redirect.callCount, 0);
      assert.equal(responseStub.render.callCount, 0);
    });

    it("redirects to the claim start page without submitting when no case reference is in the session", async () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
        {
          submitClaim: submitClaimUseCase,
        },
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      requestStub.session.claim = {
        type: "PAYMENT_ON_ACCOUNT",
        subtype: "PROFIT_COST",
      };

      await adaptor.processForm(requestStub, responseStub);

      assert.equal(submitClaimUseCase.execute.callCount, 0);
      assert.equal(responseStub.redirect.callCount, 1);
      const [redirectUrl] = responseStub.redirect.getCall(0).args;
      assert.equal(redirectUrl, "/claim");
      assert.equal(requestStub.session.lastCompletedStepIndex, 0);
      assert.equal(responseStub.render.callCount, 0);
    });
  });

  describe("renderConfirmSuccess", () => {
    it("renders the claim confirmation success view with the claim reference number from the session", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claimReferenceNumber = "99";
      requestStub.session.submittedClaimType = "PAYMENT_ON_ACCOUNT";

      adaptor.renderConfirmSuccess(requestStub, responseStub);

      assert.equal(responseStub.render.callCount, 1);
      const renderArgs = responseStub.render.getCall(0).args;
      assert.equal(renderArgs[0], "claim/confirm-success");
      const viewModel = renderArgs[1] as unknown as Record<string, unknown>;
      assert.equal(viewModel.claimReferenceNumber, "99");
      assert.equal(
        viewModel.claimTypeHeading,
        copy("pages.claim.claimType.headingLabels.PAYMENT_ON_ACCOUNT"),
      );
    });

    it("renders the final bill claim type heading", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.submittedClaimType = "FINAL_BILL";

      adaptor.renderConfirmSuccess(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0).args[1] as unknown as {
        claimTypeHeading: string;
      };
      assert.equal(
        viewModel.claimTypeHeading,
        copy("pages.claim.claimType.headingLabels.FINAL_BILL"),
      );
    });

    it("renders the final bill claim type heading for a nil bill claim", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.submittedClaimType = "NIL_BILL";

      adaptor.renderConfirmSuccess(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0).args[1] as unknown as {
        claimTypeHeading: string;
      };
      assert.equal(
        viewModel.claimTypeHeading,
        copy("pages.claim.claimType.headingLabels.FINAL_BILL"),
      );
    });
  });

  describe("renderConfirmReject", () => {
    it("renders the claim rejection view with mapped rejection reason descriptions", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claimRejectionReasons = [
        "MAX_POA_CLAIMS_EXCEEDED",
        "CLAIM_EXCEEDS_SUBSTANTIVE_COST_LIMIT",
      ];
      requestStub.session.submittedClaimType = "PAYMENT_ON_ACCOUNT";

      adaptor.renderConfirmReject(requestStub, responseStub);

      assert.equal(responseStub.render.callCount, 1);
      const renderArgs = responseStub.render.getCall(0).args;
      assert.equal(renderArgs[0], "claim/confirm-reject");
      const viewModel = renderArgs[1] as unknown as {
        csrfToken: string;
        rejectionReasonDescriptions: string[];
        claimTypeHeading: string;
      };
      assert.equal(viewModel.csrfToken, "test-token");
      assert.deepEqual(viewModel.rejectionReasonDescriptions, [
        copy("pages.claim.confirmReject.reasons.MAX_POA_CLAIMS_EXCEEDED"),
        copy(
          "pages.claim.confirmReject.reasons.CLAIM_EXCEEDS_SUBSTANTIVE_COST_LIMIT",
        ),
      ]);
      assert.equal(
        viewModel.claimTypeHeading,
        copy("pages.claim.claimType.headingLabels.PAYMENT_ON_ACCOUNT"),
      );
    });

    it("falls back to showing the raw rejection reason code when it is unknown", () => {
      const adaptor = new ConfirmAndSubmitAdaptor(
        formatter,
        claimSubmitPort,
        sessionHelper,
      );

      const responseStub = stubInterface<Response>();
      const requestStub = stubInterface<Request>();
      responseStub.locals = { csrfToken: "test-token" };
      requestStub.session.claimRejectionReasons = ["UNKNOWN_REASON_CODE"];
      requestStub.session.submittedClaimType = "FINAL_BILL";

      adaptor.renderConfirmReject(requestStub, responseStub);

      const viewModel = responseStub.render.getCall(0).args[1] as unknown as {
        rejectionReasonDescriptions: string[];
        claimTypeHeading: string;
      };

      assert.deepEqual(viewModel.rejectionReasonDescriptions, [
        "UNKNOWN_REASON_CODE",
      ]);
      assert.equal(
        viewModel.claimTypeHeading,
        copy("pages.claim.claimType.headingLabels.FINAL_BILL"),
      );
    });
  });
});
