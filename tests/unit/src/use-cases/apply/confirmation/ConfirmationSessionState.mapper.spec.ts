import { strict as assert } from "assert";
import { ConfirmationSessionStateMapper } from "#src/use-cases/apply/confirmation/ConfirmationSessionState.mapper.js";

describe("ConfirmationSessionStateMapper", () => {
  const mapper = new ConfirmationSessionStateMapper();

  for (const [sessionValue, expected] of [
    ["YES", "YES"],
    ["NO", "NO"],
    ["DONT_KNOW", "DONT_KNOW"],
  ]) {
    it(`maps the session answer ${sessionValue} to ${expected}`, () => {
      const state = mapper.map({
        clientPreviousApplicationAnswer: sessionValue,
      });

      assert.equal(state.clientPreviousApplicationAnswer, expected);
    });
  }

  it("leaves the previous application answer undefined when it is missing or unrecognised", () => {
    assert.equal(mapper.map({}).clientPreviousApplicationAnswer, undefined);
    assert.equal(
      mapper.map({ clientPreviousApplicationAnswer: "MAYBE" })
        .clientPreviousApplicationAnswer,
      undefined,
    );
  });

  it("passes the previous reference through", () => {
    assert.equal(
      mapper.map({ prevLaaReferenceInput: "INQ-ABC-DEF" })
        .prevLaaReferenceInput,
      "INQ-ABC-DEF",
    );
  });
});
