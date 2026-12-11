import { strict as assert } from "assert";
import { ValidateBeforeYouStartDeclarationUseCase } from "#src/use-cases/common/validateDeclaration/ValidateBeforeYouStartDeclaration.useCase.js";
import { copy } from "#tests/unit/helpers/copy.js";

describe("ValidateBeforeYouStartDeclarationUseCase", () => {
  it("returns validation failure when declaration is not confirmed", () => {
    const useCase = new ValidateBeforeYouStartDeclarationUseCase();

    const result = useCase.execute(undefined);

    assert.deepEqual(result, {
      status: "VALIDATION_FAILED",
      errorSummaries: {
        noDeclarationConfirmation: {
          text: copy("forms.beforeYouStartDeclaration.errors.NO_CONFIRMATION"),
        },
      },
    });
  });

  it("returns success when declaration is true", () => {
    const useCase = new ValidateBeforeYouStartDeclarationUseCase();

    const result = useCase.execute("true");

    assert.deepEqual(result, {
      status: "SUCCESS",
    });
  });
});
