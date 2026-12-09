import { strict as assert } from "assert";
import sinon from "sinon";
import { stubInterface, type StubbedInstance } from "ts-sinon";
import type { Request } from "express";
import { SessionHelper } from "#src/adaptors/presenters/utils/SessionHelper.js";
import type { DeleteUnsubmittedEvidenceFilesUseCase } from "#src/use-cases/common/deleteEvidenceFiles/DeleteUnsubmittedEvidenceFiles.useCase.js";

const ACCESS_TOKEN = "access-token-123";

const buildRequest = (session: Record<string, unknown>): Request =>
  ({ session, headers: {} }) as unknown as Request;

const buildSessionWithEvidenceFilesInEveryJourney = (): Record<
  string,
  unknown
> => ({
  accessToken: ACCESS_TOKEN,
  clientFirstName: "Client",
  coronersLetterId: "cl-1",
  coronersLetterFileName: "letter.pdf",
  claim: {
    type: "FINAL_BILL",
    evidenceFiles: [{ id: "ev-1", fileName: "one.pdf" }],
    finalBillCostTemplate: {
      costTemplateId: "tpl-1",
      costTemplateFilename: "template.xlsx",
    },
  },
});

const CORONERS_LETTER_FILE = { kind: "CORONERS_LETTER", fileId: "cl-1" };
const CLAIM_FILES = [
  { kind: "CLAIM_EVIDENCE", fileId: "ev-1" },
  { kind: "CLAIM_EVIDENCE", fileId: "tpl-1" },
];
const ALL_EVIDENCE_FILES = [CORONERS_LETTER_FILE, ...CLAIM_FILES];

describe("SessionHelper", () => {
  let deleteUnsubmittedEvidenceFiles: StubbedInstance<DeleteUnsubmittedEvidenceFilesUseCase>;
  let sessionHelper: SessionHelper;

  beforeEach(() => {
    deleteUnsubmittedEvidenceFiles =
      stubInterface<DeleteUnsubmittedEvidenceFilesUseCase>();
    deleteUnsubmittedEvidenceFiles.execute.resolves();
    sessionHelper = new SessionHelper(deleteUnsubmittedEvidenceFiles);
  });

  afterEach(() => {
    sinon.restore();
  });

  const deletedEvidenceFiles = (): unknown =>
    deleteUnsubmittedEvidenceFiles.execute.firstCall.args[0].evidenceFiles;

  describe("clearFormData()", () => {
    it("clears the form data and deletes every evidence file with the token that was in the session", async () => {
      const req = buildRequest(buildSessionWithEvidenceFilesInEveryJourney());

      await sessionHelper.clearFormData(req);

      assert.equal(req.session.clientFirstName, undefined);
      assert.equal(req.session.coronersLetterId, undefined);
      assert.equal(req.session.claim, undefined);
      assert.deepEqual(
        deleteUnsubmittedEvidenceFiles.execute.firstCall.args[0],
        { evidenceFiles: ALL_EVIDENCE_FILES, accessToken: ACCESS_TOKEN },
      );
    });

    it("does not delete the files it is told to keep but still clears them from the session", async () => {
      const req = buildRequest(buildSessionWithEvidenceFilesInEveryJourney());

      await sessionHelper.clearFormData(req, {
        keepFileIds: ["cl-1", "ev-1"],
      });

      assert.equal(req.session.coronersLetterId, undefined);
      assert.equal(req.session.claim, undefined);
      assert.deepEqual(deletedEvidenceFiles(), [
        { kind: "CLAIM_EVIDENCE", fileId: "tpl-1" },
      ]);
    });

    it("does not call the use case when the session has no evidence file ids", async () => {
      const req = buildRequest({
        accessToken: ACCESS_TOKEN,
        coronersLetterId: "",
        claim: { evidenceFiles: [] },
      });

      await sessionHelper.clearFormData(req);

      assert.equal(deleteUnsubmittedEvidenceFiles.execute.callCount, 0);
    });

    it("clears the selected office details so a new application starts without one", async () => {
      const req = buildRequest({
        selectedOfficeId: "A001B",
        selectedOfficeAddress: "1 Test Street, London",
      });

      await sessionHelper.clearFormData(req);

      assert.equal(req.session.selectedOfficeId, undefined);
      assert.equal(req.session.selectedOfficeAddress, undefined);
    });

    it("keeps the cookie and signed in user details", async () => {
      const req = buildRequest({
        clientFirstName: "value1",
        cookie: "cookieData",
        user: { name: "Provider" },
        userId: "user-1",
        firmId: "123",
        firmName: "Test Firm",
        userOfficeAccounts: ["A001B", "A002B"],
        providerEmail: "test@example.com",
        accessToken: ACCESS_TOKEN,
        roles: ["Inquests - Provider Application User"],
      });

      await sessionHelper.clearFormData(req);

      assert.equal(req.session.clientFirstName, undefined);
      assert.deepEqual(req.session, {
        clientFirstName: undefined,
        cookie: "cookieData",
        user: { name: "Provider" },
        userId: "user-1",
        firmId: "123",
        firmName: "Test Firm",
        userOfficeAccounts: ["A001B", "A002B"],
        providerEmail: "test@example.com",
        accessToken: ACCESS_TOKEN,
        roles: ["Inquests - Provider Application User"],
      });
    });

    it("keeps the csrf token so forms rendered after clearing can still be submitted", async () => {
      const req = buildRequest({
        clientFirstName: "value1",
        csrfToken: "csrf-token-123",
      });

      await sessionHelper.clearFormData(req);

      assert.equal(req.session.clientFirstName, undefined);
      assert.equal(req.session.csrfToken, "csrf-token-123");
    });

    it("keeps the session lifetime so the lifetime guard does not expire the session", async () => {
      const lifetime = {
        absoluteExpiresAt: 3,
        credentialExpiresAt: 2,
        lastActivityAt: 1,
        idleTimeoutMs: 1,
      };
      const req = buildRequest({ clientFirstName: "value1", lifetime });

      await sessionHelper.clearFormData(req);

      assert.equal(req.session.clientFirstName, undefined);
      assert.deepEqual(req.session.lifetime, lifetime);
    });
  });

  describe("destroySession()", () => {
    it("destroys the session and then deletes every evidence file with the token that was in the session", async () => {
      let filesDeletedBeforeDestroy: boolean | undefined;
      const destroy = sinon.stub().callsFake((callback: () => void) => {
        filesDeletedBeforeDestroy =
          deleteUnsubmittedEvidenceFiles.execute.called;
        callback();
      });
      const req = buildRequest({
        ...buildSessionWithEvidenceFilesInEveryJourney(),
        destroy,
      });

      await sessionHelper.destroySession(req);

      assert.equal(destroy.callCount, 1);
      assert.equal(filesDeletedBeforeDestroy, false);
      assert.deepEqual(
        deleteUnsubmittedEvidenceFiles.execute.firstCall.args[0],
        { evidenceFiles: ALL_EVIDENCE_FILES, accessToken: ACCESS_TOKEN },
      );
    });

    it("does not delete evidence files when destroying the session fails", async () => {
      const storeError = new Error("store failure");
      const req = buildRequest({
        ...buildSessionWithEvidenceFilesInEveryJourney(),
        destroy: sinon.stub().callsArgWith(0, storeError),
      });

      await assert.rejects(sessionHelper.destroySession(req), storeError);

      assert.equal(deleteUnsubmittedEvidenceFiles.execute.callCount, 0);
    });
  });

  describe("removeJourneyFiles()", () => {
    it("removes and deletes only the claim files, keeping the rest of the claim and the application", async () => {
      const req = buildRequest(buildSessionWithEvidenceFilesInEveryJourney());

      await sessionHelper.removeJourneyFiles(req, "CLAIM");

      assert.deepEqual(req.session.claim, {
        type: "FINAL_BILL",
        evidenceFiles: undefined,
        finalBillCostTemplate: undefined,
      });
      assert.equal(req.session.coronersLetterId, "cl-1");
      assert.equal(req.session.clientFirstName, "Client");
      assert.deepEqual(deletedEvidenceFiles(), CLAIM_FILES);
    });

    it("removes and deletes only the coroner's letter, keeping the rest of the application and the claim", async () => {
      const req = buildRequest(buildSessionWithEvidenceFilesInEveryJourney());

      await sessionHelper.removeJourneyFiles(req, "APPLY");

      assert.equal(req.session.coronersLetterId, undefined);
      assert.equal(req.session.coronersLetterFileName, undefined);
      assert.equal(req.session.clientFirstName, "Client");
      assert.equal(req.session.claim?.evidenceFiles?.length, 1);
      assert.deepEqual(deletedEvidenceFiles(), [CORONERS_LETTER_FILE]);
    });
  });

  it("keepSubmittedClaimFiles stops the submitted claim files being deleted but keeps the claim type", async () => {
    const req = buildRequest(buildSessionWithEvidenceFilesInEveryJourney());

    sessionHelper.keepSubmittedClaimFiles(req);

    assert.equal(req.session.claim?.type, "FINAL_BILL");
    await sessionHelper.clearFormData(req);
    assert.deepEqual(deletedEvidenceFiles(), [CORONERS_LETTER_FILE]);
  });
});
