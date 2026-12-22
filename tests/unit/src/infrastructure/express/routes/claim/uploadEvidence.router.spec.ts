import { strict as assert } from "assert";
import express from "express";
import request from "supertest";
import { stubInterface, type StubbedInstance } from "ts-sinon";
import { createUploadEvidenceRouter } from "#src/infrastructure/express/routes/claim/uploadEvidence.router.js";
import { UploadEvidenceAdaptor } from "#src/adaptors/presenters/claim/UploadEvidence/UploadEvidence.adaptor.js";
import type { DownloadEvidenceAdaptor } from "#src/adaptors/presenters/claim/DownloadEvidence/DownloadEvidence.adaptor.js";
import type { UploadEvidenceValidator } from "#src/adaptors/presenters/claim/UploadEvidence/UploadEvidence.validator.js";
import type { UploadEvidenceUseCase } from "#src/use-cases/claim/UploadEvidence.useCase.js";
import type { DeleteEvidenceUseCase } from "#src/use-cases/claim/DeleteEvidence.useCase.js";
import { createAppWithSession } from "./routerTestUtils.js";

describe("createUploadEvidenceRouter", () => {
  it("returns 200 and updates session evidenceFiles on /evidence/delete", async () => {
    const uploadEvidenceValidator = stubInterface<UploadEvidenceValidator>();
    const uploadEvidenceUseCase = stubInterface<UploadEvidenceUseCase>();
    const deleteEvidenceUseCase = stubInterface<DeleteEvidenceUseCase>();
    const downloadEvidenceAdaptor = stubInterface<DownloadEvidenceAdaptor>();

    deleteEvidenceUseCase.execute.resolves({ status: "SUCCESS" });

    const uploadEvidenceAdaptor = new UploadEvidenceAdaptor(
      uploadEvidenceValidator,
      uploadEvidenceUseCase,
      deleteEvidenceUseCase,
    );

    const sharedSession: {
      accessToken?: string;
      claim?: {
        evidenceFiles?: Array<{ id: string; fileName: string }>;
      };
    } = {
      accessToken: "token-123",
      claim: {
        evidenceFiles: [
          { id: "file-id-1", fileName: "delete-me.pdf" },
          { id: "file-id-2", fileName: "keep-me.pdf" },
        ],
      },
    };

    const router = express.Router();
    const app = createAppWithSession(
      createUploadEvidenceRouter(
        router,
        uploadEvidenceAdaptor,
        downloadEvidenceAdaptor,
      ),
      sharedSession,
    );

    const response = await request(app)
      .post("/upload-evidence/delete")
      .set("Content-Type", "application/json")
      .send({ delete: "file-id-1" });

    assert.equal(response.status, 200);
    assert.deepEqual(response.body, { success: true });
    assert.deepEqual(sharedSession.claim?.evidenceFiles, [
      { id: "file-id-2", fileName: "keep-me.pdf" },
    ]);
    assert.equal(deleteEvidenceUseCase.execute.callCount, 1);
  });
});
