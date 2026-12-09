import { strict as assert } from "assert";
import { isPreviousApplicationAnswer } from "#src/utils/previousApplicationAnswer.js";

describe("previousApplicationAnswer", () => {
  describe("isPreviousApplicationAnswer", () => {
    for (const value of ["YES", "NO", "DONT_KNOW"]) {
      it(`accepts ${value}`, () => {
        assert.equal(isPreviousApplicationAnswer(value), true);
      });
    }

    for (const value of ["true", "false", "yes", "dont-know", "", undefined]) {
      it(`rejects ${String(value)}`, () => {
        assert.equal(isPreviousApplicationAnswer(value), false);
      });
    }
  });
});
