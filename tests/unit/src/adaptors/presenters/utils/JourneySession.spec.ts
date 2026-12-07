import { strict as assert } from "assert";
import sinon from "sinon";
import { stubInterface, type StubbedInstance } from "ts-sinon";
import type { Request } from "express";
import { JourneySession } from "#src/adaptors/presenters/utils/JourneySession.js";
import { SessionHelper } from "#src/infrastructure/express/session/sessionHelpers.js";
import type { DeleteUnsubmittedEvidenceFilesUseCase } from "#src/use-cases/common/deleteEvidenceFiles/DeleteUnsubmittedEvidenceFiles.useCase.js";
import { logger } from "#src/infrastructure/logging/logger.js";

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
  claim: { evidenceFiles: [{ id: "ev-1", fileName: "one.pdf" }] },
});

describe("JourneySession", () => {
  let deleteUnsubmittedEvidenceFiles: StubbedInstance<DeleteUnsubmittedEvidenceFilesUseCase>;
  let journeySession: JourneySession;

  beforeEach(() => {
    deleteUnsubmittedEvidenceFiles =
      stubInterface<DeleteUnsubmittedEvidenceFilesUseCase>();
    deleteUnsubmittedEvidenceFiles.execute.resolves({
      deleted: [],
      failed: [],
    });
    journeySession = new JourneySession(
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
      expectedEvidenceFiles: [
        { kind: "CORONERS_LETTER", fileId: "cl-1" },
        { kind: "CLAIM_EVIDENCE", fileId: "ev-1" },
      ],
      assertSessionCleared: (req: Request) => {
        assert.equal(req.session.clientFirstName, undefined);
        assert.equal(req.session.claim, undefined);
      },
    },
    {
      method: "clearClaimAndDeleteEvidenceFiles" as const,
      buildSession: buildSessionWithEvidenceFilesInEveryJourney,
      expectedEvidenceFiles: [{ kind: "CLAIM_EVIDENCE", fileId: "ev-1" }],
      assertSessionCleared: (req: Request) => {
        assert.equal(req.session.claim, undefined);
        assert.equal(req.session.coronersLetterId, "cl-1");
      },
    },
    {
      method: "destroyAndDeleteEvidenceFiles" as const,
      buildSession: () => ({
        ...buildSessionWithEvidenceFilesInEveryJourney(),
        destroy: sinon.stub().callsArg(0),
      }),
      expectedEvidenceFiles: [
        { kind: "CORONERS_LETTER", fileId: "cl-1" },
        { kind: "CLAIM_EVIDENCE", fileId: "ev-1" },
      ],
      assertSessionCleared: (req: Request) => {
        assert.equal((req.session.destroy as sinon.SinonStub).callCount, 1);
      },
    },
  ].forEach(
    ({ method, buildSession, expectedEvidenceFiles, assertSessionCleared }) => {
      it(`${method} deletes the evidence files and token that were in the session before it was cleared`, async () => {
        const req = buildRequest(buildSession());

        await journeySession[method](req);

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
      journeySession.destroyAndDeleteEvidenceFiles(req),
      storeError,
    );

    assert.equal(deleteUnsubmittedEvidenceFiles.execute.callCount, 0);
  });

  it("does not call the use case when there are no evidence files to delete", async () => {
    const req = buildRequest({ accessToken: ACCESS_TOKEN });

    await journeySession.clearFormDataAndDeleteEvidenceFiles(req);

    assert.equal(deleteUnsubmittedEvidenceFiles.execute.callCount, 0);
  });

  it("logs how many evidence files were deleted and failed, without file ids or tokens", async () => {
    const logInfo = sinon.stub(logger, "logInfo");
    deleteUnsubmittedEvidenceFiles.execute.resolves({
      deleted: [{ kind: "CLAIM_EVIDENCE", fileId: "ev-1" }],
      failed: [{ kind: "CORONERS_LETTER", fileId: "cl-1" }],
    });
    const req = buildRequest(buildSessionWithEvidenceFilesInEveryJourney());

    await journeySession.clearFormDataAndDeleteEvidenceFiles(req);

    assert.equal(logInfo.callCount, 1);
    const [{ request, extraContext }] = logInfo.firstCall.args;
    assert.equal(request, req);
    assert.deepEqual(extraContext, {
      event: "unsubmitted_evidence_files_deleted",
      scope: "ALL",
      deleted_count: 1,
      failed_count: 1,
    });
  });
});
