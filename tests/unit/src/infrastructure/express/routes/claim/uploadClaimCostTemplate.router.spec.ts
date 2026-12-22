import { strict as assert } from "assert";
import express from "express";
import request from "supertest";
import { stubInterface } from "ts-sinon";
import { createUploadClaimCostTemplateRouter } from "#src/infrastructure/express/routes/claim/uploadClaimCostTemplate.router.js";
import { UploadClaimCostTemplateAdaptor } from "#src/adaptors/presenters/claim/UploadClaimCostTemplate/UploadClaimCostTemplate.adaptor.js";
import type { UploadClaimCostTemplateValidator } from "#src/adaptors/presenters/claim/UploadClaimCostTemplate/UploadClaimCostTemplate.validator.js";
import type { UploadEvidenceUseCase } from "#src/use-cases/claim/UploadEvidence.useCase.js";
import type { DeleteEvidenceUseCase } from "#src/use-cases/claim/DeleteEvidence.useCase.js";
import { createAppWithSession } from "./routerTestUtils.js";

describe("createUploadClaimCostTemplateRouter", () => {
  it("returns 200 and clears session claimCostTemplate on /upload-claim-cost-template/delete", async () => {
    const formValidator = stubInterface<UploadClaimCostTemplateValidator>();
    const uploadEvidenceUseCase = stubInterface<UploadEvidenceUseCase>();
    const deleteEvidenceUseCase = stubInterface<DeleteEvidenceUseCase>();

    deleteEvidenceUseCase.execute.resolves({ status: "SUCCESS" });

    const uploadClaimCostTemplateAdaptor = new UploadClaimCostTemplateAdaptor(
      formValidator,
      uploadEvidenceUseCase,
      deleteEvidenceUseCase,
    );

    const sharedSession: {
      accessToken?: string;
      claim?: {
        claimCostTemplate?: {
          costTemplateId: string;
          costTemplateFilename: string;
        };
      };
    } = {
      accessToken: "token-123",
      claim: {
        claimCostTemplate: {
          costTemplateId: "template-id-1",
          costTemplateFilename: "cost-template.xlsx",
        },
      },
    };

    const router = express.Router();
    const app = createAppWithSession(
      createUploadClaimCostTemplateRouter(
        router,
        uploadClaimCostTemplateAdaptor,
      ),
      sharedSession,
    );

    const response = await request(app)
      .post("/upload-claim-cost-template/delete")
      .set("Content-Type", "application/json")
      .send({ delete: "template-id-1" });

    assert.equal(response.status, 200);
    assert.deepEqual(response.body, { success: true });
    assert.equal(sharedSession.claim?.claimCostTemplate, undefined);
    assert.equal(deleteEvidenceUseCase.execute.callCount, 1);
  });
});
