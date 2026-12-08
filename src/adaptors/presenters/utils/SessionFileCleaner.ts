import type { Request } from "express";
import { EMPTY_ARR_LENGTH } from "#src/infrastructure/locales/constants.js";
import type { SessionHelper } from "#src/infrastructure/express/session/sessionHelpers.js";
import type { SessionData } from "express-session";
import type {
  DeleteUnsubmittedEvidenceFilesUseCase,
  EvidenceFileKind,
  EvidenceFilePendingDelete,
} from "#src/use-cases/common/deleteEvidenceFiles/DeleteUnsubmittedEvidenceFiles.useCase.js";

export class SessionFileCleaner {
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
      this.#getAllEvidenceFiles(req.session),
      () => {
        this.#sessionHelper.clearFormData(req);
      },
    );
  }

  async destroyAndDeleteEvidenceFiles(req: Request): Promise<void> {
    await this.#clearSessionAndDeleteEvidenceFiles(
      req,
      this.#getAllEvidenceFiles(req.session),
      async () => {
        await this.#sessionHelper.destroySession(req);
      },
    );
  }

  keepSubmittedClaimFiles(req: Request): void {
    const {
      session: { claim },
    } = req;
    if (claim === undefined) {
      return;
    }
    req.session.claim = {
      ...claim,
      evidenceFiles: undefined,
      finalBillCostTemplate: undefined,
    };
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

    if (evidenceFiles.length > EMPTY_ARR_LENGTH) {
      await this.#deleteUnsubmittedEvidenceFiles.execute({
        evidenceFiles,
        accessToken,
      });
    }
  }

  #getAllEvidenceFiles(
    session: Partial<SessionData>,
  ): EvidenceFilePendingDelete[] {
    return [
      ...this.#getApplicationEvidenceFiles(session),
      ...this.#getClaimEvidenceFiles(session),
    ];
  }

  #getApplicationEvidenceFiles(
    session: Partial<SessionData>,
  ): EvidenceFilePendingDelete[] {
    return this.#toEvidenceFilesPendingDelete("CORONERS_LETTER", [
      session.coronersLetterId,
    ]);
  }

  #getClaimEvidenceFiles({
    claim,
  }: Partial<SessionData>): EvidenceFilePendingDelete[] {
    return this.#toEvidenceFilesPendingDelete("CLAIM_EVIDENCE", [
      ...(claim?.evidenceFiles ?? []).map((file) => file.id),
      claim?.finalBillCostTemplate?.costTemplateId,
    ]);
  }

  #toEvidenceFilesPendingDelete(
    kind: EvidenceFileKind,
    fileIds: Array<string | undefined>,
  ): EvidenceFilePendingDelete[] {
    return fileIds
      .filter(
        (fileId): fileId is string =>
          typeof fileId === "string" && fileId !== "",
      )
      .map((fileId) => ({ kind, fileId }));
  }
}
