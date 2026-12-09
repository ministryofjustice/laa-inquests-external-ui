import type { Request } from "express";
import type { SessionData } from "express-session";
import {
  EMPTY_ARR_LENGTH,
  SESSION_KEYS_KEPT_WHEN_CLEARING_FORM_DATA,
} from "#src/infrastructure/locales/constants.js";
import { destroySession as destroyStoredSession } from "#src/infrastructure/express/session/sessionConcurrency.js";
import type {
  DeleteUnsubmittedEvidenceFilesUseCase,
  EvidenceFileKind,
  EvidenceFilePendingDelete,
} from "#src/use-cases/common/deleteEvidenceFiles/DeleteUnsubmittedEvidenceFiles.useCase.js";

export type FileJourney = "APPLY" | "CLAIM";

export interface ClearFormDataOptions {
  keepFileIds?: string[];
}

type CleanableSession = Partial<SessionData>;

interface SessionFileSource {
  journey: FileJourney;
  kind: EvidenceFileKind;
  read: (session: CleanableSession) => Array<string | undefined>;
  remove: (session: CleanableSession) => void;
}

// Every kind of uploaded file the session can hold. Add an entry here to clean up a new upload.
const SESSION_FILE_SOURCES: readonly SessionFileSource[] = [
  {
    journey: "APPLY",
    kind: "CORONERS_LETTER",
    read: (session) => [session.coronersLetterId],
    remove: (session) => {
      session.coronersLetterId = undefined;
      session.coronersLetterFileName = undefined;
    },
  },
  {
    journey: "CLAIM",
    kind: "CLAIM_EVIDENCE",
    read: ({ claim }) => (claim?.evidenceFiles ?? []).map((file) => file.id),
    remove: (session) => {
      if (session.claim !== undefined) {
        session.claim = { ...session.claim, evidenceFiles: undefined };
      }
    },
  },
  {
    journey: "CLAIM",
    kind: "CLAIM_EVIDENCE",
    read: ({ claim }) => [claim?.finalBillCostTemplate?.costTemplateId],
    remove: (session) => {
      if (session.claim !== undefined) {
        session.claim = { ...session.claim, finalBillCostTemplate: undefined };
      }
    },
  },
];

export class SessionHelper {
  readonly #deleteUnsubmittedEvidenceFiles: DeleteUnsubmittedEvidenceFilesUseCase;

  constructor(
    deleteUnsubmittedEvidenceFiles: DeleteUnsubmittedEvidenceFilesUseCase,
  ) {
    this.#deleteUnsubmittedEvidenceFiles = deleteUnsubmittedEvidenceFiles;
  }

  async clearFormData(
    req: Request,
    { keepFileIds = [] }: ClearFormDataOptions = {},
  ): Promise<void> {
    await this.#updateSessionAndDeleteFiles(
      req,
      this.#collectFiles(req.session, SESSION_FILE_SOURCES, keepFileIds),
      () => {
        this.#clearFormDataKeys(req);
      },
    );
  }

  async destroySession(req: Request): Promise<void> {
    await this.#updateSessionAndDeleteFiles(
      req,
      this.#collectFiles(req.session, SESSION_FILE_SOURCES),
      async () => {
        await destroyStoredSession(req);
      },
    );
  }

  async removeJourneyFiles(req: Request, journey: FileJourney): Promise<void> {
    const sources = SESSION_FILE_SOURCES.filter(
      (source) => source.journey === journey,
    );
    await this.#updateSessionAndDeleteFiles(
      req,
      this.#collectFiles(req.session, sources),
      () => {
        sources.forEach((source) => {
          source.remove(req.session);
        });
      },
    );
  }

  keepSubmittedClaimFiles(req: Request): void {
    SESSION_FILE_SOURCES.filter((source) => source.journey === "CLAIM").forEach(
      (source) => {
        source.remove(req.session);
      },
    );
  }

  // Reads the files and token before the session changes, then deletes the files only once the change succeeds.
  async #updateSessionAndDeleteFiles(
    req: Request,
    evidenceFiles: EvidenceFilePendingDelete[],
    updateSession: () => void | Promise<void>,
  ): Promise<void> {
    const {
      session: { accessToken },
    } = req;

    await updateSession();

    if (evidenceFiles.length > EMPTY_ARR_LENGTH) {
      await this.#deleteUnsubmittedEvidenceFiles.execute({
        evidenceFiles,
        accessToken,
      });
    }
  }

  #collectFiles(
    session: CleanableSession,
    sources: readonly SessionFileSource[],
    keepFileIds: string[] = [],
  ): EvidenceFilePendingDelete[] {
    return sources.flatMap(({ kind, read }) =>
      read(session)
        .filter(
          (fileId): fileId is string =>
            typeof fileId === "string" &&
            fileId !== "" &&
            !keepFileIds.includes(fileId),
        )
        .map((fileId) => ({ kind, fileId })),
    );
  }

  #clearFormDataKeys(req: Request): void {
    Object.keys(req.session)
      .filter((key) => !SESSION_KEYS_KEPT_WHEN_CLEARING_FORM_DATA.includes(key))
      .forEach((key) => {
        req.session[key] = undefined;
      });
  }
}
