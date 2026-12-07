import { strict as assert } from "assert";
import { stubInterface, type StubbedInstance } from "ts-sinon";
import type { DeleteCoronersLetterPort } from "#src/ports/source/inquests-api/DeleteCoronersLetter.port.js";
import type { DeleteEvidencePort } from "#src/ports/source/inquests-api/DeleteEvidence.port.js";
import { DeleteUnsubmittedEvidenceFilesUseCase } from "#src/use-cases/common/deleteEvidenceFiles/DeleteUnsubmittedEvidenceFiles.useCase.js";

const ACCESS_TOKEN = "access-token-123";

describe("DeleteUnsubmittedEvidenceFilesUseCase", () => {
  let deleteCoronersLetterPort: StubbedInstance<DeleteCoronersLetterPort>;
  let deleteEvidencePort: StubbedInstance<DeleteEvidencePort>;
  let useCase: DeleteUnsubmittedEvidenceFilesUseCase;

  beforeEach(() => {
    deleteCoronersLetterPort = stubInterface<DeleteCoronersLetterPort>();
    deleteEvidencePort = stubInterface<DeleteEvidencePort>();
    deleteCoronersLetterPort.deleteCoronersLetter.resolves({
      status: "SUCCESS",
    });
    deleteEvidencePort.deleteEvidence.resolves({ status: "SUCCESS" });
    useCase = new DeleteUnsubmittedEvidenceFilesUseCase(
      deleteCoronersLetterPort,
      deleteEvidencePort,
    );
  });

  [
    {
      kind: "CORONERS_LETTER" as const,
      expectedCall: () => ({
        stub: deleteCoronersLetterPort.deleteCoronersLetter,
        body: { coronersLetterId: "file-1" },
      }),
    },
    {
      kind: "CLAIM_EVIDENCE" as const,
      expectedCall: () => ({
        stub: deleteEvidencePort.deleteEvidence,
        body: { evidenceFileId: "file-1" },
      }),
    },
  ].forEach(({ kind, expectedCall }) => {
    it(`deletes a ${kind} evidence file through its port with the access token`, async () => {
      await useCase.execute({
        evidenceFiles: [{ kind, fileId: "file-1" }],
        accessToken: ACCESS_TOKEN,
      });

      const { stub, body } = expectedCall();
      assert.equal(stub.callCount, 1);
      assert.deepEqual(stub.firstCall.args, [body, ACCESS_TOKEN]);
    });
  });

  it("keeps deleting the remaining evidence files when some deletes fail, and reports which failed", async () => {
    deleteCoronersLetterPort.deleteCoronersLetter.resolves({
      status: "DELETE_REJECTED",
    });
    deleteEvidencePort.deleteEvidence
      .withArgs({ evidenceFileId: "ev-throws" }, ACCESS_TOKEN)
      .rejects(new Error("network down"));

    const result = await useCase.execute({
      evidenceFiles: [
        { kind: "CORONERS_LETTER", fileId: "cl-rejected" },
        { kind: "CLAIM_EVIDENCE", fileId: "ev-throws" },
        { kind: "CLAIM_EVIDENCE", fileId: "ev-ok" },
      ],
      accessToken: ACCESS_TOKEN,
    });

    assert.deepEqual(result, {
      deleted: [{ kind: "CLAIM_EVIDENCE", fileId: "ev-ok" }],
      failed: [
        { kind: "CORONERS_LETTER", fileId: "cl-rejected" },
        { kind: "CLAIM_EVIDENCE", fileId: "ev-throws" },
      ],
    });
  });
});
