import type { Request } from "express";
import { promisify } from "node:util";
import type { SessionData } from "express-session";
import type {
  EvidenceFileKind,
  EvidenceFilePendingDelete,
} from "#src/use-cases/common/deleteEvidenceFiles/DeleteUnsubmittedEvidenceFiles.useCase.js";

const toEvidenceFilesPendingDelete = (
  kind: EvidenceFileKind,
  fileIds: Array<string | undefined>,
): EvidenceFilePendingDelete[] =>
  fileIds
    .filter(
      (fileId): fileId is string => typeof fileId === "string" && fileId !== "",
    )
    .map((fileId) => ({ kind, fileId }));

const getApplyEvidenceFiles = (
  session: Partial<SessionData>,
): EvidenceFilePendingDelete[] =>
  toEvidenceFilesPendingDelete("CORONERS_LETTER", [session.coronersLetterId]);

const getClaimEvidenceFiles = ({
  claim,
}: Partial<SessionData>): EvidenceFilePendingDelete[] =>
  toEvidenceFilesPendingDelete("CLAIM_EVIDENCE", [
    ...(claim?.evidenceFiles ?? []).map((file) => file.id),
    claim?.finalBillCostTemplate?.costTemplateId,
  ]);

export class SessionHelper {
  getEvidenceFilesToDelete(req: Request): EvidenceFilePendingDelete[] {
    return [
      ...getApplyEvidenceFiles(req.session),
      ...getClaimEvidenceFiles(req.session),
    ];
  }

  getClaimEvidenceFilesToDelete(req: Request): EvidenceFilePendingDelete[] {
    return getClaimEvidenceFiles(req.session);
  }

  deleteClaimEvidenceFilesFromSession(req: Request): void {
    if (req.session.claim === undefined) {
      return;
    }
    req.session.claim = {
      ...req.session.claim,
      evidenceFiles: undefined,
      finalBillCostTemplate: undefined,
    };
  }

  clearClaimData(req: Request): void {
    req.session.claim = undefined;
  }

  async destroySession(req: Request): Promise<void> {
    await promisify((callback: (err: unknown) => void): void => {
      req.session.destroy(callback);
    })();
  }

  storeSessionData(
    req: Request,
    namespace: string,
    data: Record<string, string>,
  ): void {
    req.session[namespace] = data;
  }

  getSessionData(
    req: Request,
    namespace: string,
  ): Record<string, unknown> | null {
    const { session } = req;
    const { [namespace]: data } = session;
    return typeof data === "object" && data !== null && !Array.isArray(data)
      ? data
      : null;
  }

  clearSessionData(req: Request, namespace: string): void {
    req.session[namespace] = undefined;
  }

  async reloadSession(req: Request): Promise<void> {
    const reload = promisify((callback: (err: unknown) => void): void => {
      req.session.reload(callback);
    });
    await reload();
  }

  clearFormData(req: Request): void {
    const sessionKeys = Object.keys(req.session);
    sessionKeys
      .filter(
        (k) =>
          ![
            "cookie",
            "user",
            "userId",
            "firmId",
            "firmName",
            "userOfficeAccounts",
            "providerEmail",
            "accessToken",
            "roles",
            "csrfToken",
            "lifetime",
          ].includes(k),
      )
      .forEach((key) => {
        req.session[key] = undefined;
      });
  }

  /**
   * Clear all session data for form original values
   * Removes any session keys that contain 'Original' in the name
   */
  clearAllOriginalFormData(req: Request): void {
    // Get all session keys and filter for ones containing 'Original'
    const sessionKeys = Object.keys(req.session);
    const originalDataKeys = sessionKeys.filter((key) =>
      key.includes("Original"),
    );

    // Clear each original form data key
    originalDataKeys.forEach((key) => {
      req.session[key] = undefined;
    });
  }

  storeOriginalFormData(
    req: Request,
    namespace: string,
    formData: Record<string, unknown>,
  ): void {
    // Convert all form values to strings for consistent comparison
    const stringifiedData: Record<string, string> = {};

    for (const [key, value] of Object.entries(formData)) {
      // Convert all values to strings, handling null/undefined as empty string
      stringifiedData[key] = value?.toString() ?? "";
    }

    this.storeSessionData(req, namespace, stringifiedData);
  }
}
