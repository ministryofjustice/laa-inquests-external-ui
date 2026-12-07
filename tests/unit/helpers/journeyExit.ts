import { strict as assert } from "assert";
import { stubInterface, type StubbedInstance } from "ts-sinon";
import type { Request } from "express";
import type { JourneyExitHelper } from "#src/adaptors/presenters/utils/JourneyExit.helper.js";
import type { JourneyScope } from "#src/adaptors/presenters/utils/journeyUploads.js";

const EXPECTED_EXIT_CALLS = 1;
const FIRST_CALL = 0;

export const stubJourneyExitHelper = (): StubbedInstance<JourneyExitHelper> => {
  const journeyExitHelper = stubInterface<JourneyExitHelper>();
  journeyExitHelper.exit.callsFake(async (_req, _scope, clearSession) => {
    await clearSession();
  });
  return journeyExitHelper;
};

export const assertExitedJourney = (
  journeyExitHelper: StubbedInstance<JourneyExitHelper>,
  req: Request,
  scope: JourneyScope,
): void => {
  assert.equal(journeyExitHelper.exit.callCount, EXPECTED_EXIT_CALLS);
  const {
    args: [exitedReq, exitedScope],
  } = journeyExitHelper.exit.getCall(FIRST_CALL);
  assert.equal(exitedReq, req);
  assert.equal(exitedScope, scope);
};
