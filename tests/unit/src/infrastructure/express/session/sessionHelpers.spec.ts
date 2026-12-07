/**
 * Session Helpers Unit    it('stores data under specified namespace', () => {
      const req = createMockRequest({});
      const testData = { name: 'John', age: '25' }; // Use strings as required

      storeSessionData(req, 'testNamespace', testData);

      expect(req.session.testNamespace).to.deep.equal(testData);
    });*
 * Template examples for session management utility functions.
 * Shows patterns for testing form data storage and retrieval.
 */

import { describe, it, beforeEach } from "mocha";
import { expect } from "chai";
import type { Request } from "express";
import { SessionHelper } from "#src/infrastructure/express/session/sessionHelpers.js";

// Mock request factory with session
function createMockRequest(sessionData: Record<string, any> = {}): Request {
  return {
    session: { ...sessionData },
  } as Request;
}

describe("Session Helpers", () => {
  let sessionHelper: SessionHelper;

  beforeEach(() => {
    sessionHelper = new SessionHelper();
  });

  describe("storeSessionData()", () => {
    it("stores data under specified namespace", () => {
      const req = createMockRequest();
      const testData = { name: "John", age: "30" };

      sessionHelper.storeSessionData(req, "testNamespace", testData);

      expect(req.session.testNamespace).to.deep.equal(testData);
    });
  });

  describe("getSessionData()", () => {
    it("retrieves data from specified namespace", () => {
      const sessionData = { testNamespace: { name: "John", age: "30" } };
      const req = createMockRequest(sessionData);

      const result = sessionHelper.getSessionData(req, "testNamespace");

      expect(result).to.deep.equal({ name: "John", age: "30" });
    });

    it("returns null when namespace does not exist", () => {
      const req = createMockRequest();

      const result = sessionHelper.getSessionData(req, "nonexistent");

      expect(result).to.be.null;
    });
  });

  describe("clearSessionData()", () => {
    it("clears data from specified namespace", () => {
      const req = createMockRequest({ testNamespace: { data: "value" } });

      sessionHelper.clearSessionData(req, "testNamespace");

      expect(req.session.testNamespace).to.be.undefined;
    });
  });

  describe("clearFormData()", () => {
    it("clears all session data other than cookie", () => {
      const req = createMockRequest({
        clientFirstName: "value1",
        clientLastName: "value2",
        cookie: "cookieData",
      });

      sessionHelper.clearFormData(req);
      expect(req.session.clientFirstName).to.be.undefined;
      expect(req.session.clientLastName).to.be.undefined;
      expect(req.session.cookie).to.equal("cookieData");
    });

    it("clears the selected office details so a new application starts without one", () => {
      const req = createMockRequest({
        selectedOfficeId: "A001B",
        selectedOfficeAddress: "1 Test Street, London",
      });

      sessionHelper.clearFormData(req);

      expect(req.session.selectedOfficeId).to.be.undefined;
      expect(req.session.selectedOfficeAddress).to.be.undefined;
    });

    it("preserves firmId, firmName, userOfficeAccounts, providerEmail, accessToken and roles after clearing apply form data", () => {
      const req = createMockRequest({
        clientFirstName: "value1",
        firmId: "123",
        firmName: "Test Firm",
        userOfficeAccounts: ["A001B", "A002B"],
        providerEmail: "test@example.com",
        accessToken: "access-token-123",
        roles: ["Inquests - Provider Application User"],
        cookie: "cookieData",
      });

      sessionHelper.clearFormData(req);
      expect(req.session.clientFirstName).to.be.undefined;
      expect(req.session.firmId).to.equal("123");
      expect(req.session.firmName).to.equal("Test Firm");
      expect(req.session.userOfficeAccounts).to.deep.equal(["A001B", "A002B"]);
      expect(req.session.providerEmail).to.equal("test@example.com");
      expect(req.session.accessToken).to.equal("access-token-123");
      expect(req.session.roles).to.deep.equal([
        "Inquests - Provider Application User",
      ]);
    });

    it("preserves the csrf token so forms rendered after clearing can still be submitted", () => {
      const req = createMockRequest({
        clientFirstName: "value1",
        csrfToken: "csrf-token-123",
      });

      sessionHelper.clearFormData(req);
      expect(req.session.clientFirstName).to.be.undefined;
      expect(req.session.csrfToken).to.equal("csrf-token-123");
    });

    it("preserves the session lifetime so the lifetime guard does not expire the session", () => {
      const lifetime = {
        absoluteExpiresAt: 3,
        credentialExpiresAt: 2,
        lastActivityAt: 1,
        idleTimeoutMs: 1,
      };
      const req = createMockRequest({ clientFirstName: "value1", lifetime });

      sessionHelper.clearFormData(req);
      expect(req.session.clientFirstName).to.be.undefined;
      expect(req.session.lifetime).to.deep.equal(lifetime);
    });
  });

  describe("getEvidenceFilesToDelete()", () => {
    it("ignores empty file ids", () => {
      const req = createMockRequest({ coronersLetterId: "" });

      expect(sessionHelper.getEvidenceFilesToDelete(req)).to.deep.equal([]);
    });
  });

  describe("getClaimEvidenceFilesToDelete()", () => {
    it("gets every evidence file and the final bill template", () => {
      const req = createMockRequest({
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
      });

      expect(sessionHelper.getClaimEvidenceFilesToDelete(req)).to.deep.equal([
        { kind: "CLAIM_EVIDENCE", fileId: "ev-1" },
        { kind: "CLAIM_EVIDENCE", fileId: "ev-2" },
        { kind: "CLAIM_EVIDENCE", fileId: "tpl-1" },
      ]);
    });
  });

  describe("deleteClaimEvidenceFilesFromSession()", () => {
    it("leaves no claim evidence files to delete but keeps the other claim details", () => {
      const req = createMockRequest({
        claim: {
          type: "FINAL_BILL",
          caseReference: "INQ-YYY-001",
          evidenceFiles: [{ id: "ev-1", fileName: "one.pdf" }],
          finalBillCostTemplate: {
            costTemplateId: "tpl-1",
            costTemplateFilename: "template.xlsx",
          },
        },
      });

      sessionHelper.deleteClaimEvidenceFilesFromSession(req);

      expect(sessionHelper.getClaimEvidenceFilesToDelete(req)).to.deep.equal(
        [],
      );
      expect(req.session.claim).to.include({
        type: "FINAL_BILL",
        caseReference: "INQ-YYY-001",
      });
    });
  });

  describe("storeOriginalFormData()", () => {
    it("converts and stores form data as strings", () => {
      const req = createMockRequest({});
      const formData = { name: "John", age: 30, active: true, empty: null };

      sessionHelper.storeOriginalFormData(req, "testOriginal", formData);
      const stored = sessionHelper.getSessionData(req, "testOriginal");

      expect(stored).to.deep.equal({
        name: "John",
        age: "30",
        active: "true",
        empty: "",
      });
    });
  });

  describe("reloadSession()", () => {
    it("reloads the session from the store", async () => {
      let reloaded = false;
      const req = {
        session: {
          reload: (callback: (err?: unknown) => void) => {
            reloaded = true;
            callback();
          },
        },
      } as unknown as Request;

      await sessionHelper.reloadSession(req);

      expect(reloaded).to.equal(true);
    });

    it("rejects when the session cannot be reloaded", async () => {
      const reloadError = new Error("session not found");
      const req = {
        session: {
          reload: (callback: (err?: unknown) => void) => {
            callback(reloadError);
          },
        },
      } as unknown as Request;

      const error = await sessionHelper
        .reloadSession(req)
        .catch((err: unknown) => err);

      expect(error).to.equal(reloadError);
    });
  });
});
