import { assert } from "chai";
import type { SessionData } from "express-session";
import {
  collectPendingUploads,
  releaseSubmittedUploads,
} from "#src/adaptors/presenters/utils/journeyUploads.js";
import { JOURNEY_TYPES } from "#src/infrastructure/config/journeySequences.js";

const ALL_JOURNEY_TYPES = Object.values(JOURNEY_TYPES).filter(
  (value): value is JOURNEY_TYPES => typeof value === "number",
);

const buildSessionWithUploadsInEveryJourney = (): Partial<SessionData> => ({
  coronersLetterId: "cl-1",
  coronersLetterFileName: "letter.pdf",
  claim: {
    evidenceFiles: [{ id: "ev-1", fileName: "one.pdf" }],
    finalBillCostTemplate: {
      costTemplateId: "tpl-1",
      costTemplateFilename: "template.xlsx",
    },
  },
});

describe("journeyUploads", () => {
  describe("collectPendingUploads()", () => {
    it("collects the coroners letter for the apply journey", () => {
      const session: Partial<SessionData> = { coronersLetterId: "cl-1" };

      assert.deepEqual(collectPendingUploads(session, JOURNEY_TYPES.APPLY), [
        { kind: "CORONERS_LETTER", fileId: "cl-1" },
      ]);
    });

    it("collects evidence files and the final bill template for the claim journey", () => {
      const session: Partial<SessionData> = {
        claim: {
          evidenceFiles: [
            { id: "ev-1", fileName: "one.pdf" },
            { id: "ev-2", fileName: "two.pdf" },
          ],
          finalBillCostTemplate: {
            costTemplateId: "tpl-1",
            costTemplateFilename: "template.xlsx",
          },
        },
      };

      assert.deepEqual(collectPendingUploads(session, JOURNEY_TYPES.CLAIM), [
        { kind: "CLAIM_EVIDENCE", fileId: "ev-1" },
        { kind: "CLAIM_EVIDENCE", fileId: "ev-2" },
        { kind: "CLAIM_EVIDENCE", fileId: "tpl-1" },
      ]);
    });

    it("ignores empty file ids", () => {
      const session: Partial<SessionData> = { coronersLetterId: "" };

      assert.deepEqual(collectPendingUploads(session, JOURNEY_TYPES.APPLY), []);
    });

    it("only collects uploads from the requested journey", () => {
      const session: Partial<SessionData> = {
        coronersLetterId: "cl-1",
        claim: { evidenceFiles: [{ id: "ev-1", fileName: "one.pdf" }] },
      };

      assert.deepEqual(collectPendingUploads(session, JOURNEY_TYPES.CLAIM), [
        { kind: "CLAIM_EVIDENCE", fileId: "ev-1" },
      ]);
    });

    it("collects uploads from every journey when the scope is ALL", () => {
      const session: Partial<SessionData> = {
        coronersLetterId: "cl-1",
        claim: { evidenceFiles: [{ id: "ev-1", fileName: "one.pdf" }] },
      };

      assert.deepEqual(collectPendingUploads(session, "ALL"), [
        { kind: "CORONERS_LETTER", fileId: "cl-1" },
        { kind: "CLAIM_EVIDENCE", fileId: "ev-1" },
      ]);
    });
  });

  describe("releaseSubmittedUploads()", () => {
    ALL_JOURNEY_TYPES.forEach((journey) => {
      it(`leaves no uploads to collect for journey ${JOURNEY_TYPES[journey]}`, () => {
        const session = buildSessionWithUploadsInEveryJourney();

        releaseSubmittedUploads(session, journey);

        assert.deepEqual(collectPendingUploads(session, journey), []);
      });
    });

    it("clears the coroners letter file name for the apply journey", () => {
      const session = buildSessionWithUploadsInEveryJourney();

      releaseSubmittedUploads(session, JOURNEY_TYPES.APPLY);

      assert.isUndefined(session.coronersLetterFileName);
    });

    it("keeps claim details that are not uploads for the claim journey", () => {
      const session: Partial<SessionData> = {
        claim: {
          type: "FINAL_BILL",
          caseReference: "INQ-YYY-001",
          evidenceFiles: [{ id: "ev-1", fileName: "one.pdf" }],
        },
      };

      releaseSubmittedUploads(session, JOURNEY_TYPES.CLAIM);

      assert.include(session.claim, {
        type: "FINAL_BILL",
        caseReference: "INQ-YYY-001",
      });
    });
  });
});
