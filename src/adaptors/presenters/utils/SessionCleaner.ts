import type { Request } from "express";
import { EMPTY_ARR_LENGTH } from "#src/infrastructure/locales/constants.js";
import type { SessionHelper } from "#src/infrastructure/express/session/sessionHelpers.js";
import type { SessionData } from "express-session";
import type {
  DeleteUnsubmittedEvidenceFilesUseCase,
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

const getAllEvidenceFiles = (
  session: Partial<SessionData>,
): EvidenceFilePendingDelete[] => [
  ...getApplyEvidenceFiles(session),
  ...getClaimEvidenceFiles(session),
];

export class SessionCleaner {
  readonly #sessionHelper: SessionHelper;
  readonly #deleteUnsubmittedEvidenceFiles: DeleteUnsubmittedEvidenceFilesUseCase;

  constructor(
    sessionHelper: SessionHelper,
    deleteUnsubmittedEvidenceFiles: DeleteUnsubmittedEvidenceFilesUseCase,
  ) {
    this.#sessionHelper = sessionHelper;
    this.#deleteUnsubmittedEvidenceFiles = deleteUnsubmittedEvidenceFiles;
  }

  async clearFormDataAndDeleteEvidenceFiles(req: Request): Promise<void> {
    await this.#clearSessionAndDeleteEvidenceFiles(
      req,
      getAllEvidenceFiles(req.session),
      () => {
        this.#sessionHelper.clearFormData(req);
      },
    );
  }

  async clearClaimAndDeleteEvidenceFiles(req: Request): Promise<void> {
    await this.#clearSessionAndDeleteEvidenceFiles(
      req,
      getClaimEvidenceFiles(req.session),
      () => {
        this.#sessionHelper.clearClaimData(req);
      },
    );
  }

  async destroyAndDeleteEvidenceFiles(req: Request): Promise<void> {
    await this.#clearSessionAndDeleteEvidenceFiles(
      req,
      getAllEvidenceFiles(req.session),
      async () => {
        await this.#sessionHelper.destroySession(req);
      },
    );
  }

  async #clearSessionAndDeleteEvidenceFiles(
    req: Request,
    evidenceFiles: EvidenceFilePendingDelete[],
    clearSession: () => void | Promise<void>,
  ): Promise<void> {
    const {
      session: { accessToken },
    } = req;

    await clearSession();

    if (evidenceFiles.length === EMPTY_ARR_LENGTH) {
      return;
    }

    await this.#deleteUnsubmittedEvidenceFiles.execute({
      evidenceFiles,
      accessToken,
    });
  }
}
