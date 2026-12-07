import axios from "axios";
import config from "#src/infrastructure/config/config.js";
import { DeleteCoronersLetterAdaptor } from "#src/adaptors/source/inquests-api/apply/DeleteCoronersLetter/DeleteCoronersLetter.adaptor.js";
import { DeleteEvidenceAdaptor } from "#src/adaptors/source/inquests-api/claim/DeleteEvidence/DeleteEvidence.adaptor.js";
import { DiscardUnsubmittedUploadsUseCase } from "#src/use-cases/common/discardUploads/DiscardUnsubmittedUploads.useCase.js";
import { JourneyExitHelper } from "#src/adaptors/presenters/utils/JourneyExit.helper.js";

// Shared by the routes and app-level middleware (e.g. the session lifetime guard),
// so the delete adaptors are only constructed once.
export const deleteCoronersLetterSource = new DeleteCoronersLetterAdaptor(
  axios.create(),
  config.INQUESTS_API_URL,
);

export const deleteEvidenceSource = new DeleteEvidenceAdaptor(
  axios.create(),
  config.INQUESTS_API_URL,
);

export const journeyExitHelper = new JourneyExitHelper(
  new DiscardUnsubmittedUploadsUseCase(
    deleteCoronersLetterSource,
    deleteEvidenceSource,
  ),
);
