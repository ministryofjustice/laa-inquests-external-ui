import type { SessionData } from "express-session";
import { JOURNEY_TYPES } from "#src/infrastructure/config/journeySequences.js";
import type {
  PendingUpload,
  UploadKind,
} from "#src/use-cases/common/discardUploads/models/pendingUpload.types.js";

type JourneySession = Partial<SessionData>;

interface JourneyUploadDefinition {
  collect: (session: JourneySession) => PendingUpload[];
  release: (session: JourneySession) => void;
}

const buildPendingUploadsFromFileIds = (
  kind: UploadKind,
  fileIds: Array<string | undefined>,
): PendingUpload[] =>
  fileIds
    .filter(
      (fileId): fileId is string => typeof fileId === "string" && fileId !== "",
    )
    .map((fileId) => ({ kind, fileId }));

// The only place that knows where each journey keeps its uploaded file references in the session.
const JOURNEY_UPLOADS: Record<JOURNEY_TYPES, JourneyUploadDefinition> = {
  [JOURNEY_TYPES.APPLY]: {
    collect: (session) =>
      buildPendingUploadsFromFileIds("CORONERS_LETTER", [
        session.coronersLetterId,
      ]),
    release: (session) => {
      session.coronersLetterId = undefined;
      session.coronersLetterFileName = undefined;
    },
  },
  [JOURNEY_TYPES.CLAIM]: {
    collect: ({ claim }) =>
      buildPendingUploadsFromFileIds("CLAIM_EVIDENCE", [
        ...(claim?.evidenceFiles ?? []).map((file) => file.id),
        claim?.finalBillCostTemplate?.costTemplateId,
      ]),
    release: (session) => {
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

export type JourneyScope = JOURNEY_TYPES | "ALL";

const getUploadDefinitionsForScope = (
  scope: JourneyScope,
): JourneyUploadDefinition[] =>
  scope === "ALL" ? Object.values(JOURNEY_UPLOADS) : [JOURNEY_UPLOADS[scope]];

export const collectPendingUploads = (
  session: JourneySession,
  scope: JourneyScope,
): PendingUpload[] =>
  getUploadDefinitionsForScope(scope).flatMap((definition) =>
    definition.collect(session),
  );

// Called on successful submit so submitted files are never treated as abandoned.
export const releaseSubmittedUploads = (
  session: JourneySession,
  journey: JOURNEY_TYPES,
): void => {
  JOURNEY_UPLOADS[journey].release(session);
};
