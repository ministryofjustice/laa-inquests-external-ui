import { strict as assert } from "assert";
import sinon from "sinon";
import { stubInterface, type StubbedInstance } from "ts-sinon";
import type { Request } from "express";
import { SessionFileCleaner } from "#src/adaptors/presenters/utils/SessionFileCleaner.js";
import { SessionHelper } from "#src/infrastructure/express/session/sessionHelpers.js";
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
  claim: {
    evidenceFiles: [{ id: "ev-1", fileName: "one.pdf" }],
    finalBillCostTemplate: {
      costTemplateId: "tpl-1",
      costTemplateFilename: "template.xlsx",
    },
  },
});

const ALL_EVIDENCE_FILES = [
  { kind: "CORONERS_LETTER", fileId: "cl-1" },
  { kind: "CLAIM_EVIDENCE", fileId: "ev-1" },
  { kind: "CLAIM_EVIDENCE", fileId: "tpl-1" },
];

describe("SessionFileCleaner", () => {
  let deleteUnsubmittedEvidenceFiles: StubbedInstance<DeleteUnsubmittedEvidenceFilesUseCase>;
  let sessionFileCleaner: SessionFileCleaner;

  beforeEach(() => {
    deleteUnsubmittedEvidenceFiles =
      stubInterface<DeleteUnsubmittedEvidenceFilesUseCase>();
    deleteUnsubmittedEvidenceFiles.execute.resolves();
    sessionFileCleaner = new SessionFileCleaner(
      new SessionHelper(),
      deleteUnsubmittedEvidenceFiles,
    );
  });

  afterEach(() => {
    sinon.restore();
  });

  [
    {
      method: "clearFormDataAndDeleteEvidenceFiles" as const,
      buildSession: buildSessionWithEvidenceFilesInEveryJourney,
      expectedEvidenceFiles: ALL_EVIDENCE_FILES,
      assertSessionCleared: (req: Request) => {
        assert.equal(req.session.clientFirstName, undefined);
        assert.equal(req.session.claim, undefined);
      },
    },
    {
      method: "destroyAndDeleteEvidenceFiles" as const,
      buildSession: () => ({
        ...buildSessionWithEvidenceFilesInEveryJourney(),
        destroy: sinon.stub().callsArg(0),
      }),
      expectedEvidenceFiles: ALL_EVIDENCE_FILES,
      assertSessionCleared: (req: Request) => {
        assert.equal((req.session.destroy as sinon.SinonStub).callCount, 1);
      },
    },
  ].forEach(
    ({ method, buildSession, expectedEvidenceFiles, assertSessionCleared }) => {
      it(`${method} deletes the evidence files and token that were in the session before it was cleared`, async () => {
        const req = buildRequest(buildSession());

        await sessionFileCleaner[method](req);

        assertSessionCleared(req);
        assert.equal(deleteUnsubmittedEvidenceFiles.execute.callCount, 1);
        assert.deepEqual(
          deleteUnsubmittedEvidenceFiles.execute.firstCall.args[0],
          { evidenceFiles: expectedEvidenceFiles, accessToken: ACCESS_TOKEN },
        );
      });
    },
  );

  it("does not delete evidence files when clearing the session fails", async () => {
    const storeError = new Error("store failure");
    const req = buildRequest({
      ...buildSessionWithEvidenceFilesInEveryJourney(),
      destroy: sinon.stub().callsArgWith(0, storeError),
    });

    await assert.rejects(
      sessionFileCleaner.destroyAndDeleteEvidenceFiles(req),
      storeError,
    );

    assert.equal(deleteUnsubmittedEvidenceFiles.execute.callCount, 0);
  });

  it("does not call the use case when the session has no evidence file ids", async () => {
    const req = buildRequest({
      accessToken: ACCESS_TOKEN,
      coronersLetterId: "",
      claim: { evidenceFiles: [] },
    });

    await sessionFileCleaner.clearFormDataAndDeleteEvidenceFiles(req);

    assert.equal(deleteUnsubmittedEvidenceFiles.execute.callCount, 0);
  });

  it("keepSubmittedClaimFiles stops the submitted claim files being deleted but keeps the claim type", async () => {
    const req = buildRequest(buildSessionWithEvidenceFilesInEveryJourney());
    req.session.claim = { ...req.session.claim, type: "FINAL_BILL" };

    sessionFileCleaner.keepSubmittedClaimFiles(req);

    assert.equal(req.session.claim?.type, "FINAL_BILL");
    await sessionFileCleaner.clearFormDataAndDeleteEvidenceFiles(req);
    assert.deepEqual(
      deleteUnsubmittedEvidenceFiles.execute.firstCall.args[0].evidenceFiles,
      [{ kind: "CORONERS_LETTER", fileId: "cl-1" }],
    );
  });
});
