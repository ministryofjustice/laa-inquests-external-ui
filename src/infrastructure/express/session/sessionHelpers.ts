import type { Request } from "express";
import { promisify } from "node:util";
import type { SessionData } from "express-session";
import { JOURNEY_TYPES } from "#src/infrastructure/config/journeySequences.js";
import type {
  EvidenceFileKind,
  EvidenceFilePendingDelete,
} from "#src/use-cases/common/deleteEvidenceFiles/DeleteUnsubmittedEvidenceFiles.useCase.js";

export const ALL_JOURNEYS = "ALL" as const;
export type JourneyScope = JOURNEY_TYPES | typeof ALL_JOURNEYS;

type JourneySessionData = Partial<SessionData>;

interface EvidenceFilesInJourneySession {
  get: (session: JourneySessionData) => EvidenceFilePendingDelete[];
  deleteFromSession: (session: JourneySessionData) => void;
}

const toEvidenceFilesPendingDelete = (
  kind: EvidenceFileKind,
  fileIds: Array<string | undefined>,
): EvidenceFilePendingDelete[] =>
  fileIds
    .filter(
      (fileId): fileId is string => typeof fileId === "string" && fileId !== "",
    )
    .map((fileId) => ({ kind, fileId }));

const EVIDENCE_FILES_IN_SESSION: Record<
  JOURNEY_TYPES,
  EvidenceFilesInJourneySession
> = {
  [JOURNEY_TYPES.APPLY]: {
    get: (session) =>
      toEvidenceFilesPendingDelete("CORONERS_LETTER", [
        session.coronersLetterId,
      ]),
    deleteFromSession: (session) => {
      session.coronersLetterId = undefined;
      session.coronersLetterFileName = undefined;
    },
  },
  [JOURNEY_TYPES.CLAIM]: {
    get: ({ claim }) =>
      toEvidenceFilesPendingDelete("CLAIM_EVIDENCE", [
        ...(claim?.evidenceFiles ?? []).map((file) => file.id),
        claim?.finalBillCostTemplate?.costTemplateId,
      ]),
    deleteFromSession: (session) => {
      if (session.claim === undefined) {
        return;
      }
      session.claim = {
        ...session.claim,
        evidenceFiles: undefined,
        finalBillCostTemplate: undefined,
      };
    },
  },
};

const isJourneyType = (value: unknown): value is JOURNEY_TYPES =>
  typeof value === "number";

const getJourneysInScope = (scope: JourneyScope): JOURNEY_TYPES[] =>
  scope === ALL_JOURNEYS
    ? Object.values(JOURNEY_TYPES).filter(isJourneyType)
    : [scope];

export class SessionHelper {
  getEvidenceFilesToDelete(
    req: Request,
    scope: JourneyScope,
  ): EvidenceFilePendingDelete[] {
    return getJourneysInScope(scope).flatMap((journey) =>
      EVIDENCE_FILES_IN_SESSION[journey].get(req.session),
    );
  }

  deleteEvidenceFilesFromSession(req: Request, journey: JOURNEY_TYPES): void {
    EVIDENCE_FILES_IN_SESSION[journey].deleteFromSession(req.session);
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
