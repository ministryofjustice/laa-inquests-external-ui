import type { Request } from "express";
import { JOURNEY_TYPES } from "#src/infrastructure/config/journeySequences.js";
import { EMPTY_ARR_LENGTH } from "#src/infrastructure/locales/constants.js";
import { logger } from "#src/infrastructure/logging/logger.js";
import {
  ALL_JOURNEYS,
  type JourneyScope,
  type SessionHelper,
} from "#src/infrastructure/express/session/sessionHelpers.js";
import type { DeleteUnsubmittedEvidenceFilesUseCase } from "#src/use-cases/common/deleteEvidenceFiles/DeleteUnsubmittedEvidenceFiles.useCase.js";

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
    await this.#deleteEvidenceFilesAfter(req, ALL_JOURNEYS, () => {
      this.#sessionHelper.clearFormData(req);
    });
  }

  async clearClaimAndDeleteEvidenceFiles(req: Request): Promise<void> {
    await this.#deleteEvidenceFilesAfter(req, JOURNEY_TYPES.CLAIM, () => {
      this.#sessionHelper.clearClaimData(req);
    });
  }

  async destroyAndDeleteEvidenceFiles(req: Request): Promise<void> {
    await this.#deleteEvidenceFilesAfter(req, ALL_JOURNEYS, async () => {
      await this.#sessionHelper.destroySession(req);
    });
  }

  async #deleteEvidenceFilesAfter(
    req: Request,
    scope: JourneyScope,
    clearSession: () => void | Promise<void>,
  ): Promise<void> {
    const evidenceFiles = this.#sessionHelper.getEvidenceFilesToDelete(
      req,
      scope,
    );
    const {
      session: { accessToken },
    } = req;

    await clearSession();

    if (evidenceFiles.length === EMPTY_ARR_LENGTH) {
      return;
    }

    const { deleted, failed } =
      await this.#deleteUnsubmittedEvidenceFiles.execute({
        evidenceFiles,
        accessToken,
      });

    logger.logInfo({
      functionName: "journey_session",
      message: "Deleted unsubmitted evidence files",
      request: req,
      extraContext: {
        event: "unsubmitted_evidence_files_deleted",
        scope: String(scope),
        deleted_count: deleted.length,
        failed_count: failed.length,
      },
    });
  }
}
