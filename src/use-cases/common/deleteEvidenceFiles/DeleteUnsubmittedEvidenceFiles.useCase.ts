import type { DeleteCoronersLetterPort } from "#src/ports/source/inquests-api/DeleteCoronersLetter.port.js";
import type { DeleteEvidencePort } from "#src/ports/source/inquests-api/DeleteEvidence.port.js";

export type EvidenceFileKind = "CORONERS_LETTER" | "CLAIM_EVIDENCE";

export interface EvidenceFilePendingDelete {
  kind: EvidenceFileKind;
  fileId: string;
}

export interface DeleteUnsubmittedEvidenceFilesInput {
  evidenceFiles: EvidenceFilePendingDelete[];
  accessToken: string | undefined;
}

export interface DeleteUnsubmittedEvidenceFilesResult {
  deleted: EvidenceFilePendingDelete[];
  failed: EvidenceFilePendingDelete[];
}

type DeleteEvidenceFile = (
  fileId: string,
  accessToken: string | undefined,
) => Promise<{ status: string }>;

export class DeleteUnsubmittedEvidenceFilesUseCase {
  readonly #deleteEvidenceFileByKind: Record<
    EvidenceFileKind,
    DeleteEvidenceFile
  >;

  constructor(
    deleteCoronersLetterPort: DeleteCoronersLetterPort,
    deleteEvidencePort: DeleteEvidencePort,
  ) {
    this.#deleteEvidenceFileByKind = {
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

  async execute({
    evidenceFiles,
    accessToken,
  }: DeleteUnsubmittedEvidenceFilesInput): Promise<DeleteUnsubmittedEvidenceFilesResult> {
    const outcomes = await Promise.allSettled(
      evidenceFiles.map(
        async ({ kind, fileId }) =>
          await this.#deleteEvidenceFileByKind[kind](fileId, accessToken),
      ),
    );

    const wasDeleted = (index: number): boolean => {
      const { [index]: outcome } = outcomes;
      return (
        outcome.status === "fulfilled" && outcome.value.status === "SUCCESS"
      );
    };

    return {
      deleted: evidenceFiles.filter((_, index) => wasDeleted(index)),
      failed: evidenceFiles.filter((_, index) => !wasDeleted(index)),
    };
  }
}
