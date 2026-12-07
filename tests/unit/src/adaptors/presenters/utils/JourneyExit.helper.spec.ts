import { strict as assert } from "assert";
import sinon from "sinon";
import { stubInterface, type StubbedInstance } from "ts-sinon";
import type { Request } from "express";
import type { SessionData } from "express-session";
import { JourneyExitHelper } from "#src/adaptors/presenters/utils/JourneyExit.helper.js";
import type { DiscardUnsubmittedUploadsUseCase } from "#src/use-cases/common/discardUploads/DiscardUnsubmittedUploads.useCase.js";
import { logger } from "#src/infrastructure/logging/logger.js";

const ACCESS_TOKEN = "access-token-123";

const buildRequest = (session: Partial<SessionData>): Request =>
  ({ session, headers: {} }) as unknown as Request;

const clearEverything = (req: Request) => (): void => {
  Object.keys(req.session).forEach((key) => {
    req.session[key] = undefined;
  });
};

describe("JourneyExitHelper", () => {
  let discardUseCase: StubbedInstance<DiscardUnsubmittedUploadsUseCase>;
  let helper: JourneyExitHelper;

  beforeEach(() => {
    discardUseCase = stubInterface<DiscardUnsubmittedUploadsUseCase>();
    discardUseCase.execute.resolves({ discarded: [], failed: [] });
    helper = new JourneyExitHelper(discardUseCase);
  });

  afterEach(() => {
    sinon.restore();
  });

  describe("exit()", () => {
    it("discards the uploads and token that were in the session before it was cleared", async () => {
      const req = buildRequest({
        coronersLetterId: "cl-1",
        accessToken: ACCESS_TOKEN,
      });

      await helper.exit(req, "ALL", clearEverything(req));

      assert.equal(discardUseCase.execute.callCount, 1);
      assert.deepEqual(discardUseCase.execute.firstCall.args[0], {
        uploads: [{ kind: "CORONERS_LETTER", fileId: "cl-1" }],
        accessToken: ACCESS_TOKEN,
      });
    });

    it("clears the session once and does not call the use case when there is nothing to discard", async () => {
      const req = buildRequest({ accessToken: ACCESS_TOKEN });
      let clearCount = 0;

      await helper.exit(req, "ALL", () => {
        clearCount += 1;
      });

      assert.equal(clearCount, 1);
      assert.equal(discardUseCase.execute.callCount, 0);
    });

    it("logs how many uploads were discarded and failed, without file ids or tokens", async () => {
      const logInfo = sinon.stub(logger, "logInfo");
      discardUseCase.execute.resolves({
        discarded: [{ kind: "CLAIM_EVIDENCE", fileId: "ev-1" }],
        failed: [{ kind: "CORONERS_LETTER", fileId: "cl-1" }],
      });
      const req = buildRequest({
        coronersLetterId: "cl-1",
        claim: { evidenceFiles: [{ id: "ev-1", fileName: "one.pdf" }] },
        accessToken: ACCESS_TOKEN,
      });

      await helper.exit(req, "ALL", clearEverything(req));

      assert.equal(logInfo.callCount, 1);
      const [{ request, extraContext }] = logInfo.firstCall.args;
      assert.equal(request, req);
      assert.deepEqual(extraContext, {
        event: "journey_uploads_discarded",
        scope: "ALL",
        discarded_count: 1,
        failed_count: 1,
      });
    });
  });

  describe("snapshot()", () => {
    it("returns a discard function that uses the uploads and token captured when the snapshot was taken", async () => {
      const req = buildRequest({
        coronersLetterId: "cl-1",
        accessToken: ACCESS_TOKEN,
      });

      const discardCapturedUploads = helper.snapshot(req, "ALL");
      clearEverything(req)();
      await discardCapturedUploads();

      assert.equal(discardUseCase.execute.callCount, 1);
      assert.deepEqual(discardUseCase.execute.firstCall.args[0], {
        uploads: [{ kind: "CORONERS_LETTER", fileId: "cl-1" }],
        accessToken: ACCESS_TOKEN,
      });
    });
  });
});
