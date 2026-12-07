import type { Request } from "express";
import type { DiscardUnsubmittedUploadsUseCase } from "#src/use-cases/common/discardUploads/DiscardUnsubmittedUploads.useCase.js";
import {
  collectPendingUploads,
  type JourneyScope,
} from "#src/adaptors/presenters/utils/journeyUploads.js";
import { logger } from "#src/infrastructure/logging/logger.js";

const NO_UPLOADS = 0;

export class JourneyExitHelper {
  readonly #discardUnsubmittedUploadsUseCase: DiscardUnsubmittedUploadsUseCase;

  constructor(
    discardUnsubmittedUploadsUseCase: DiscardUnsubmittedUploadsUseCase,
  ) {
    this.#discardUnsubmittedUploadsUseCase = discardUnsubmittedUploadsUseCase;
  }

  // For session-clearing steps that can be awaited (e.g. clearFormData).
  async exit(
    req: Request,
    scope: JourneyScope,
    clearSession: () => void | Promise<void>,
  ): Promise<void> {
    const discardCapturedUploads = this.snapshot(req, scope);
    await clearSession();
    await discardCapturedUploads();
  }

  // Captures uploads and the access token now, because clearing or destroying
  // the session removes both. Use directly when the session is cleared in a
  // callback (e.g. session.destroy), and call the returned function afterwards.
  snapshot(req: Request, scope: JourneyScope): () => Promise<void> {
    const { session } = req;
    const uploads = collectPendingUploads(session, scope);
    const { accessToken } = session;

    return async (): Promise<void> => {
      if (uploads.length === NO_UPLOADS) {
        return;
      }

      const { discarded, failed } =
        await this.#discardUnsubmittedUploadsUseCase.execute({
          uploads,
          accessToken,
        });

      logger.logInfo({
        functionName: "journey_exit_helper",
        message: "Discarded unsubmitted uploads on journey exit",
        request: req,
        extraContext: {
          event: "journey_uploads_discarded",
          scope: String(scope),
          discarded_count: discarded.length,
          failed_count: failed.length,
        },
      });
    };
  }
}
