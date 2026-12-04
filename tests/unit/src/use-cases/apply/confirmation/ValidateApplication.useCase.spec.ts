import { strict as assert } from "assert";
import { ValidateApplicationUseCase } from "#src/use-cases/apply/confirmation/ValidateApplication.useCase.js";
import { VALIDATE_APPLICATION_ERROR } from "#src/infrastructure/locales/constants.js";
import { uuid } from "#node_modules/zod/v4/classic/external.cjs";

describe("ValidateApplicationUseCase", () => {
  it("returns validation failure when the coroner's letter has not been uploaded", () => {
    const useCase = new ValidateApplicationUseCase();

    const result = useCase.execute({});

    assert.deepEqual(result, {
      status: "VALIDATION_FAILED",
      errorSummaries: {
        coronersLetterError: {
          text: VALIDATE_APPLICATION_ERROR.NO_CORONERS_LETTER,
        },
      },
    });
  });

  it("returns success when the coroner's letter has been uploaded", () => {
    const useCase = new ValidateApplicationUseCase();

    const result = useCase.execute({ coronersLetterId: String(uuid()) });

    assert.deepEqual(result, {
      status: "SUCCESS",
    });
  });
});
