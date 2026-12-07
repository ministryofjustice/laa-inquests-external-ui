import type { DeleteCoronersLetterPort } from "#src/ports/source/inquests-api/DeleteCoronersLetter.port.js";
import type { DeleteEvidencePort } from "#src/ports/source/inquests-api/DeleteEvidence.port.js";
import type {
  PendingUpload,
  UploadKind,
} from "#src/use-cases/common/discardUploads/models/pendingUpload.types.js";

export interface DiscardUnsubmittedUploadsInput {
  uploads: PendingUpload[];
  accessToken: string | undefined;
}

export interface DiscardUnsubmittedUploadsResult {
  discarded: PendingUpload[];
  failed: PendingUpload[];
}

type DeleteUpload = (
  fileId: string,
  accessToken: string | undefined,
) => Promise<{ status: string }>;

export class DiscardUnsubmittedUploadsUseCase {
  readonly #deleteUploadByKind: Record<UploadKind, DeleteUpload>;

  constructor(
    deleteCoronersLetterPort: DeleteCoronersLetterPort,
    deleteEvidencePort: DeleteEvidencePort,
  ) {
    this.#deleteUploadByKind = {
      CORONERS_LETTER: async (coronersLetterId, accessToken) =>
        await deleteCoronersLetterPort.deleteCoronersLetter(
          { coronersLetterId },
          accessToken,
        ),
      CLAIM_EVIDENCE: async (evidenceFileId, accessToken) =>
        await deleteEvidencePort.deleteEvidence(
          { evidenceFileId },
          accessToken,
        ),
    };
  }

  // Best effort: one failed delete must not stop the others. The adaptors log
  // and report their own failures, so this only reports the outcome.
  async execute({
    uploads,
    accessToken,
  }: DiscardUnsubmittedUploadsInput): Promise<DiscardUnsubmittedUploadsResult> {
    const outcomes = await Promise.allSettled(
      uploads.map(
        async ({ kind, fileId }) =>
          await this.#deleteUploadByKind[kind](fileId, accessToken),
      ),
    );

    const wasDeleted = (index: number): boolean => {
      const { [index]: outcome } = outcomes;
      return (
        outcome.status === "fulfilled" && outcome.value.status === "SUCCESS"
      );
    };

    return {
      discarded: uploads.filter((_, index) => wasDeleted(index)),
      failed: uploads.filter((_, index) => !wasDeleted(index)),
    };
  }
}
