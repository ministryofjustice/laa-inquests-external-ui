import type { Request } from "express";
import { EMPTY_ARR_LENGTH } from "#src/infrastructure/locales/constants.js";
import type { SessionHelper } from "#src/infrastructure/express/session/sessionHelpers.js";
import type {
  DeleteUnsubmittedEvidenceFilesUseCase,
  EvidenceFilePendingDelete,
} from "#src/use-cases/common/deleteEvidenceFiles/DeleteUnsubmittedEvidenceFiles.useCase.js";

export class JourneySession {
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
    await this.#deleteEvidenceFilesAfter(
      req,
      this.#sessionHelper.getEvidenceFilesToDelete(req),
      () => {
        this.#sessionHelper.clearFormData(req);
      },
    );
  }

  async clearClaimAndDeleteEvidenceFiles(req: Request): Promise<void> {
    await this.#deleteEvidenceFilesAfter(
      req,
      this.#sessionHelper.getClaimEvidenceFilesToDelete(req),
      () => {
        this.#sessionHelper.clearClaimData(req);
      },
    );
  }

  async destroyAndDeleteEvidenceFiles(req: Request): Promise<void> {
    await this.#deleteEvidenceFilesAfter(
      req,
      this.#sessionHelper.getEvidenceFilesToDelete(req),
      async () => {
        await this.#sessionHelper.destroySession(req);
      },
    );
  }

  async #deleteEvidenceFilesAfter(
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
